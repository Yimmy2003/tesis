#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
source "${SCRIPT_DIR}/_common.sh"

BACKUP_DIR="${BACKUP_DIR:-/var/backups/aquatrack}"
LOG_FILE="${BACKUP_LOG:-${BACKUP_DIR}/backup.log}"
DB_NAME="${DB_NAME:-aquatrack}"
VERIFY_DB="${VERIFY_DB:-aquatrack_verify_$(date '+%Y%m%d_%H%M%S')_$$}"
KEY_TABLES="${KEY_TABLES:-api_persona api_usuario api_club api_deportista api_pagohistorial api_asistencia api_socio api_competencia django_migrations}"
dump_argument="${1:-}"
temporary_sql=""
verify_created=0

umask 077
trap 'rc=$?; log_failure "$rc" "verificación fallida"; if [[ -n "$temporary_sql" ]]; then rm -f -- "$temporary_sql"; fi; if ((verify_created)); then mysql_cmd --batch --skip-column-names -e "DROP DATABASE IF EXISTS \`$VERIFY_DB\`" 2>/dev/null || true; fi; exit "$rc"' EXIT

prepare_log
require_defaults_file
validate_db_name "${DB_NAME}"
validate_db_name "${VERIFY_DB}"
[[ "${VERIFY_DB}" != "${DB_NAME}" ]] || die "VERIFY_DB debe ser distinta de DB_NAME"

read -r -a tables <<<"${KEY_TABLES}"
((${#tables[@]} > 0)) || die "KEY_TABLES está vacío"

dump="$(resolve_dump "${dump_argument}")"
[[ "${dump}" == *.sql.gz ]] || die "el volcado debe estar comprimido (.sql.gz): ${dump}"

source_count="$(mysql_cmd --batch --skip-column-names -e "SELECT COUNT(*) FROM information_schema.SCHEMATA WHERE SCHEMA_NAME='${DB_NAME}'")"
[[ "${source_count}" == 1 ]] || die "no existe la base de referencia ${DB_NAME}"

mysql_cmd -e "DROP DATABASE IF EXISTS \`${VERIFY_DB}\`"
mysql_cmd -e "CREATE DATABASE \`${VERIFY_DB}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
verify_created=1

temporary_sql="$(mktemp "${TMPDIR:-/tmp}/aquatrack-verify.XXXXXX")"
gzip -cd -- "${dump}" >"${temporary_sql}"
mysql_cmd "${VERIFY_DB}" <"${temporary_sql}"
rm -f -- "${temporary_sql}"
temporary_sql=""

mismatches=0
for table in "${tables[@]}"; do
    original="$(count_rows "${DB_NAME}" "${table}")"
    restored="$(count_rows "${VERIFY_DB}" "${table}")"
    if [[ "${original}" == "${restored}" ]]; then
        log "OK ${table}: ${original} filas"
    else
        log "ERROR ${table}: ${original} filas en ${DB_NAME}, ${restored} filas en el respaldo"
        mismatches=$((mismatches + 1))
    fi
done
((mismatches == 0)) || die "${mismatches} tablas con conteos distintos"

log "OK verificación ${dump}: ${#tables[@]} tablas coinciden con ${DB_NAME}"
