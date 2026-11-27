#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
source "${SCRIPT_DIR}/_common.sh"

BACKUP_DIR="${BACKUP_DIR:-/var/backups/aquatrack}"
LOG_FILE="${BACKUP_LOG:-${BACKUP_DIR}/backup.log}"
TARGET_DB="${TARGET_DB:-${DB_NAME:-aquatrack}}"
dump_argument="${1:-}"
temporary_sql=""

umask 077
trap 'rc=$?; log_failure "$rc" "restauración fallida"; if [[ -n "$temporary_sql" ]]; then rm -f -- "$temporary_sql"; fi; exit "$rc"' EXIT

prepare_log
require_defaults_file
validate_db_name "${TARGET_DB}"

dump="$(resolve_dump "${dump_argument}")"
[[ "${dump}" == *.sql.gz ]] || die "el volcado debe estar comprimido (.sql.gz): ${dump}"

schema_count="$(mysql_cmd --batch --skip-column-names -e "SELECT COUNT(*) FROM information_schema.SCHEMATA WHERE SCHEMA_NAME='${TARGET_DB}'")"
[[ "${schema_count}" == 1 ]] || die "la base destino no existe; crea ${TARGET_DB} vacía antes de restaurar"
table_count="$(mysql_cmd --batch --skip-column-names -e "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='${TARGET_DB}'")"
[[ "${table_count}" == 0 ]] || die "la base destino no está vacía: contiene ${table_count} tablas"

printf 'Restaurar %s en la base vacía %s. Escribe RESTAURAR para confirmar: ' "${dump}" "${TARGET_DB}" >&2
IFS= read -r confirmation || die "confirmación cancelada"
[[ "${confirmation}" == RESTAURAR ]] || die "confirmación cancelada"

temporary_sql="$(mktemp "${TMPDIR:-/tmp}/aquatrack-restore.XXXXXX")"
gzip -cd -- "${dump}" >"${temporary_sql}"
mysql_cmd "${TARGET_DB}" <"${temporary_sql}"

log "OK restaurado ${dump} en ${TARGET_DB}"
