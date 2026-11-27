#!/usr/bin/env bash

ERROR_LOGGED=0

log() {
    local timestamp
    timestamp="$(date '+%Y-%m-%d %H:%M:%S %z')"
    if [[ -n "${LOG_FILE:-}" ]] && : >>"${LOG_FILE}" 2>/dev/null; then
        printf '%s %s\n' "${timestamp}" "$*" >>"${LOG_FILE}"
    fi
    printf '%s %s\n' "${timestamp}" "$*" >&2
}

die() {
    log "ERROR $*"
    ERROR_LOGGED=1
    exit 1
}

log_failure() {
    local code="$1" message="$2"
    if ((code != 0)) && ((ERROR_LOGGED == 0)); then
        log "ERROR ${message} (código ${code})"
    fi
}

prepare_log() {
    install -d -m 700 "$(dirname -- "${LOG_FILE:?LOG_FILE no definido}")" || return 1
    : >>"${LOG_FILE}" || return 1
    chmod 600 "${LOG_FILE}" || return 1
}

require_defaults_file() {
    [[ -n "${MYSQL_DEFAULTS_FILE:-}" ]] || die "define MYSQL_DEFAULTS_FILE con la ruta del archivo de opciones MySQL"
    [[ -f "${MYSQL_DEFAULTS_FILE}" ]] || die "no existe el archivo de opciones MySQL: ${MYSQL_DEFAULTS_FILE}"
    local mode
    mode="$(stat -c '%a' "${MYSQL_DEFAULTS_FILE}" 2>/dev/null || stat -f '%Lp' "${MYSQL_DEFAULTS_FILE}" 2>/dev/null)"
    [[ "${mode}" == 600 ]] || die "el archivo de opciones MySQL debe tener permisos 600 (tiene ${mode:-desconocidos})"
}

mysql_cmd() {
    mysql --defaults-extra-file="${MYSQL_DEFAULTS_FILE}" "$@"
}

dump_cmd() {
    mysqldump --defaults-extra-file="${MYSQL_DEFAULTS_FILE}" "$@"
}

validate_db_name() {
    [[ "$1" =~ ^[A-Za-z0-9_]+$ ]] || die "nombre de base inválido: $1"
}

validate_table_name() {
    [[ "$1" =~ ^[A-Za-z0-9_]+$ ]] || die "nombre de tabla inválido: $1"
}

count_rows() {
    local database="$1" table="$2"
    validate_db_name "${database}"
    validate_table_name "${table}"
    mysql_cmd --batch --skip-column-names -e "SELECT COUNT(*) FROM \`${database}\`.\`${table}\`"
}

latest_snapshot() {
    local base="$1" latest="" candidate
    [[ -d "${base}" ]] || die "no existe el directorio de respaldos: ${base}"
    while IFS= read -r candidate; do
        latest="${candidate}"
    done < <(find "${base}" -mindepth 1 -maxdepth 1 -type d -name '20??-??-??_*' | sort)
    [[ -n "${latest}" ]] || die "no hay respaldos en ${base}"
    printf '%s\n' "${latest}"
}

dump_from_snapshot() {
    local snapshot="$1" dump
    local -a dumps=()
    mapfile -t dumps < <(find "${snapshot}" -maxdepth 1 -type f -name 'db-*.sql.gz' | sort)
    (( ${#dumps[@]} == 1 )) || die "el respaldo ${snapshot} no contiene un único volcado SQL"
    printf '%s\n' "${dumps[0]}"
}

resolve_dump() {
    local argument="$1" snapshot
    if [[ -n "${argument}" ]]; then
        if [[ -d "${argument}" ]]; then
            dump_from_snapshot "${argument}"
        elif [[ -f "${argument}" ]]; then
            printf '%s\n' "${argument}"
        else
            die "la ruta de respaldo no existe: ${argument}"
        fi
    else
        snapshot="$(latest_snapshot "${BACKUP_DIR}/daily")"
        dump_from_snapshot "${snapshot}"
    fi
}
