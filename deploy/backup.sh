#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
source "${SCRIPT_DIR}/_common.sh"

BACKUP_DIR="${BACKUP_DIR:-/var/backups/aquatrack}"
LOG_FILE="${BACKUP_LOG:-${BACKUP_DIR}/backup.log}"
DB_NAME="${DB_NAME:-aquatrack}"
KEEP_DAILY="${KEEP_DAILY:-7}"
KEEP_WEEKLY="${KEEP_WEEKLY:-4}"
REMOTE_DEST="${REMOTE_DEST:-}"

umask 077
trap 'rc=$?; log_failure "$rc" "respaldo fallido"; exit "$rc"' EXIT

prepare_log
install -d -m 700 "${BACKUP_DIR}" "${BACKUP_DIR}/daily" "${BACKUP_DIR}/weekly"

[[ -n "${MEDIA_DIR:-}" ]] || die "define MEDIA_DIR con la ruta absoluta de /media"
[[ "${MEDIA_DIR}" == /* ]] || die "MEDIA_DIR debe ser una ruta absoluta"
[[ -d "${MEDIA_DIR}" ]] || die "no existe MEDIA_DIR: ${MEDIA_DIR}"
[[ "${KEEP_DAILY}" =~ ^[0-9]+$ ]] || die "KEEP_DAILY debe ser un entero"
[[ "${KEEP_WEEKLY}" =~ ^[0-9]+$ ]] || die "KEEP_WEEKLY debe ser un entero"
validate_db_name "${DB_NAME}"
require_defaults_file

rotate() {
    local directory="$1" keep="$2"
    local -a snapshots=()
    mapfile -t snapshots < <(find "${directory}" -mindepth 1 -maxdepth 1 -type d -name '20??-??-??_*' | sort)
    while ((${#snapshots[@]} > keep)); do
        rm -rf -- "${snapshots[0]}"
        snapshots=("${snapshots[@]:1}")
    done
}

timestamp="$(date '+%Y-%m-%d_%H%M%S')"
week_key="$(date '+%G-W%V')"
snapshot="${BACKUP_DIR}/daily/${timestamp}"
mkdir -m 700 "${snapshot}"

sql_part="${snapshot}/db-${timestamp}.sql.gz.part"
media_part="${snapshot}/media-${timestamp}.tar.gz.part"

dump_cmd --single-transaction --routines --triggers --no-tablespaces "${DB_NAME}" | gzip -c >"${sql_part}"
mv -- "${sql_part}" "${sql_part%.part}"

tar -czf "${media_part}" -C "$(dirname -- "${MEDIA_DIR}")" "$(basename -- "${MEDIA_DIR}")"
mv -- "${media_part}" "${media_part%.part}"

if ((KEEP_WEEKLY > 0)); then
    is_new_week=1
    for weekly in "${BACKUP_DIR}"/weekly/*; do
        [[ -d "${weekly}" ]] || continue
        if [[ -f "${weekly}/week.txt" ]] && [[ "$(<"${weekly}/week.txt")" == "${week_key}" ]]; then
            is_new_week=0
        fi
    done
    if ((is_new_week)); then
        weekly_snapshot="${BACKUP_DIR}/weekly/${timestamp}"
        mkdir -m 700 "${weekly_snapshot}"
        cp -p -- "${snapshot}"/db-*.sql.gz "${snapshot}"/media-*.tar.gz "${weekly_snapshot}/"
        printf '%s\n' "${week_key}" >"${weekly_snapshot}/week.txt"
        log "OK copia semanal ${timestamp}"
    fi
fi

rotate "${BACKUP_DIR}/daily" "${KEEP_DAILY}"
rotate "${BACKUP_DIR}/weekly" "${KEEP_WEEKLY}"

if [[ -n "${REMOTE_DEST}" ]]; then
    rsync -az --delete -- "${BACKUP_DIR}/" "${REMOTE_DEST}/" || die "falló la copia remota a ${REMOTE_DEST}"
    log "OK copia remota ${timestamp} en ${REMOTE_DEST}"
fi

log "OK respaldo ${timestamp}: base ${DB_NAME} y media ${MEDIA_DIR} en ${snapshot}"
