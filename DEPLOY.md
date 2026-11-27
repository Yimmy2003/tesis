# Despliegue en producción

Guía para ejecutar AquaTrack con Django + Gunicorn detrás de Nginx.

## 1. Requisitos del servidor

- Linux con systemd y Nginx.
- Python 3.12 o compatible.
- Node.js y npm para compilar el frontend.
- Un dominio con certificado TLS (por ejemplo, Let's Encrypt).

Instala las dependencias base en Debian/Ubuntu:

```bash
sudo apt update
sudo apt install -y python3-venv python3-pip nginx nodejs npm
```

Para compilar `mysqlclient` en Debian/Ubuntu también hacen falta las cabeceras del cliente MySQL/MariaDB:

```bash
sudo apt install -y python3-dev default-libmysqlclient-dev pkg-config build-essential
```

En RHEL/Fedora el equivalente es:

```bash
sudo dnf install -y python3-devel mysql-devel pkg-config gcc
```

## 2. Copiar el proyecto e instalar dependencias

Se asume que el proyecto estará en `/opt/aquatrack`:

```bash
sudo mkdir -p /opt/aquatrack
sudo chown -R www-data:www-data /opt/aquatrack
cd /opt/aquatrack

python3 -m venv backend/.venv
backend/.venv/bin/pip install --upgrade pip
backend/.venv/bin/pip install -r backend/requirements.txt
```

## 3. Configurar variables de entorno

Crea el archivo `backend/.env` a partir de `backend/.env.example`:

```bash
cp backend/.env.example backend/.env
chmod 600 backend/.env
```

Contenido mínimo esperado, usando valores reales:

```dotenv
SECRET_KEY=valor-generado-con-django
DEBUG=False
ALLOWED_HOSTS=tudominio.com,www.tudominio.com
CORS_ALLOWED_ORIGINS=https://tudominio.com,https://www.tudominio.com
CSRF_TRUSTED_ORIGINS=https://tudominio.com,https://www.tudominio.com
SECURE_HSTS_SECONDS=3600
LOG_LEVEL=INFO
LOG_FILE=/var/log/aquatrack/aquatrack.log
```

Crea el directorio de logs antes de iniciar Gunicorn; los permisos y la rotación se explican en la sección 11.

Genera `SECRET_KEY` sin reutilizar valores de ejemplo:

```bash
cd /opt/aquatrack/backend
.venv/bin/python -c "from django.core.management.utils import get_random_secret_key; print(get_random_secret_key())"
```

Notas:

- `ALLOWED_HOSTS` se escribe sin esquema (`tudominio.com`, `www.tudominio.com`).
- `CORS_ALLOWED_ORIGINS` y `CSRF_TRUSTED_ORIGINS` se escriben con esquema (`https://...`).
- Con `DEBUG=False`, `CORS_ALLOW_ALL_ORIGINS` queda desactivado automáticamente.
- No subas `backend/.env` al repositorio.

## 4. Preparar la base de datos y archivos estáticos

La conexión se configura completamente desde variables de entorno `DB_*` en `backend/.env`.

Con `DEBUG=True` y sin `DB_ENGINE`, se usa SQLite en `backend/db.sqlite3`. Ese es el modo de desarrollo y no requiere instalar un servidor de base de datos.

### 4.1 Instalar y crear la base MySQL

Para producción se requiere MySQL 8.4 o superior, o MariaDB 10.11 o superior. En Debian/Ubuntu:

```bash
sudo apt update
sudo apt install -y mysql-server
sudo systemctl enable --now mysql
sudo mysql_secure_installation
```

Crea la base con `utf8mb4_unicode_ci` y un usuario exclusivo para la aplicación:

```bash
sudo mysql
```

```sql
CREATE DATABASE aquatrack
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

CREATE USER 'aquatrack'@'localhost'
  IDENTIFIED BY 'contraseña-segura';

GRANT ALL PRIVILEGES ON aquatrack.* TO 'aquatrack'@'localhost';

-- Django crea y destruye esta base al ejecutar los tests.
GRANT ALL PRIVILEGES ON `test_aquatrack`.* TO 'aquatrack'@'localhost';

FLUSH PRIVILEGES;
EXIT;
```

Notas:

- Si cambias `DB_NAME`, ajusta también el nombre de la base de pruebas: `test_<DB_NAME>`.
- El usuario debe poder crear y eliminar la base de pruebas; por eso se otorga `ALL PRIVILEGES` sobre `test_aquatrack.*`.
- Si la base está en otro servidor, crea el usuario para la IP del servidor de aplicación y limita el puerto 3306 con firewall.
- La aplicación usa `utf8mb4` en la conexión y `utf8mb4_unicode_ci` en la base.
- Las tablas de zonas horarias son **recomendadas, no obligatorias**. `resumen_financiero` agrupa por mes con un offset fijo `-05:00` porque Ecuador no aplica horario de verano; ese resumen funciona sin las tablas. Cárgalas si en el futuro usas zonas horarias por nombre (`America/Guayaquil`) en `TruncMonth`, `CONVERT_TZ` u otras consultas SQL.

```bash
sudo mysql_tzinfo_to_sql /usr/share/zoneinfo | sudo mysql mysql
```

Verifica que la conversión devuelva un valor y no `NULL`:

```bash
mysql -u root -p -e "SELECT CONVERT_TZ('2026-01-01 00:00:00','UTC','America/Guayaquil');"
```

Si no cargas las tablas, el resumen financiero actual sigue funcionando; solo fallarán consultas futuras que usen nombres de zona horaria.

La base y las columnas de texto usan `utf8mb4_unicode_ci`. Eso significa que MySQL no distingue mayúsculas ni tildes al comparar u ordenar textos. Afecta búsquedas (`icontains`, `iexact`) y restricciones `UNIQUE`, por ejemplo en `Usuario.email` y `Club.nombre`. SQLite sí distingue tildes y, fuera de ASCII, también mayúsculas. Valida búsquedas y duplicados directamente contra MySQL; no asumas que SQLite devolverá el mismo resultado.

### 4.2 Configurar MySQL en `.env`

Completa las variables de base de datos en `backend/.env`:

```dotenv
DEBUG=False
DB_ENGINE=django.db.backends.mysql
DB_NAME=aquatrack
DB_USER=aquatrack
DB_PASSWORD=contraseña-segura
DB_HOST=localhost
DB_PORT=3306
```

No uses el usuario `root` de MySQL para la aplicación y no subas `.env` al repositorio.

### 4.3 Migrar, crear el administrador y recopilar estáticos

```bash
cd /opt/aquatrack/backend
sudo -u www-data .venv/bin/python manage.py migrate
sudo -u www-data env \
  ADMIN_PASSWORD='una-contraseña-segura' \
  ADMIN_EMAIL='admin@tudominio.com' \
  .venv/bin/python manage.py create_admin
sudo -u www-data .venv/bin/python manage.py collectstatic --noinput
```

La migración `0033_configpago_singleton_and_more` agrega `ConfigPago.singleton` y reemplaza la restricción de `id=1` por un `UNIQUE` + `CHECK` portable. La migración `0022` quedó sin operaciones; el singleton real está en `0033`. No requiere pasos manuales. Si migras una copia SQLite existente, haz un respaldo antes: Django reconstruye la tabla `api_configpago`.

Verifica la configuración de producción:

```bash
cd /opt/aquatrack/backend
sudo -u www-data .venv/bin/python manage.py check --deploy
```

### 4.4 Verificar MySQL antes de desplegar

```bash
mysql -u aquatrack -p aquatrack -e "
SELECT VERSION();
SELECT DEFAULT_CHARACTER_SET_NAME, DEFAULT_COLLATION_NAME
FROM information_schema.SCHEMATA WHERE SCHEMA_NAME = DATABASE();
SHOW CREATE TABLE api_configpago;
"
```

La tabla debe mostrar `configpago_singleton_unico` y `configpago_singleton`. Después ejecuta la suite completa contra MySQL; Django crea y destruye `test_aquatrack`:

```bash
cd /opt/aquatrack/backend
.venv/bin/python manage.py test --noinput
```

## 5. Compilar el frontend

```bash
cd /opt/aquatrack/frontend
npm ci
npm run build
```

El resultado queda en `frontend/dist`. Nginx lo usará como raíz del sitio y aplicará fallback a `index.html` para las rutas de React Router.

## 6. Servicio systemd con Gunicorn

Crea `/etc/systemd/system/aquatrack.service`:

```ini
[Unit]
Description=AquaTrack (Django + Gunicorn)
After=network.target

[Service]
User=www-data
Group=www-data
WorkingDirectory=/opt/aquatrack/backend
EnvironmentFile=/opt/aquatrack/backend/.env
ExecStart=/opt/aquatrack/backend/.venv/bin/gunicorn core.wsgi:application \
    --bind unix:/run/aquatrack/gunicorn.sock \
    --workers 3 \
    --timeout 120 \
    --access-logfile - \
    --error-logfile -
RuntimeDirectory=aquatrack
RuntimeDirectoryMode=0750
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
```

Activa el servicio:

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now aquatrack
sudo systemctl status aquatrack
```

## 7. Nginx

Ejemplo de `/etc/nginx/sites-available/aquatrack`:

```nginx
upstream aquatrack_app {
    server unix:/run/aquatrack/gunicorn.sock;
}

server {
    listen 80;
    server_name tudominio.com www.tudominio.com;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    server_name tudominio.com www.tudominio.com;

    ssl_certificate     /etc/letsencrypt/live/tudominio.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/tudominio.com/privkey.pem;

    client_max_body_size 20M;

    # Nginx sirve el frontend compilado. Las rutas de React Router que no
    # existen como archivo caen a index.html (fallback SPA).
    root /opt/aquatrack/frontend/dist;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    # Solo la API y el admin se proxyfican a Gunicorn.
    location /api/ {
        proxy_pass http://aquatrack_app;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 120s;
    }

    location /admin/ {
        proxy_pass http://aquatrack_app;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location /static/ {
        alias /opt/aquatrack/backend/staticfiles/;
        expires 30d;
        access_log off;
    }

    # Las fotos de deportistas y los comprobantes son privados.
    # Solo se sirven mediante X-Accel-Redirect desde los endpoints de la API.
    location /media/deportistas/fotos/ {
        deny all;
    }

    location /media/comprobantes/ {
        deny all;
    }

    # Location interna para X-Accel-Redirect. No es accesible desde Internet.
    location /protected-media/ {
        internal;
        alias /opt/aquatrack/backend/media/;

        # Django ya envía X-Content-Type-Options, pero Nginx lo descarta al
        # servir la redirección interna; hay que repetirlo aquí.
        add_header X-Content-Type-Options nosniff always;

        access_log off;
    }

    # Archivos públicos, como los logos de club.
    location /media/ {
        alias /opt/aquatrack/backend/media/;
        expires 7d;
        access_log off;
    }
}
```

Activa el sitio:

```bash
sudo ln -s /etc/nginx/sites-available/aquatrack /etc/nginx/sites-enabled/aquatrack
sudo nginx -t
sudo systemctl reload nginx
```

Asegura que `backend/media` sea escribible por el usuario de Gunicorn:

```bash
sudo mkdir -p /opt/aquatrack/backend/media
sudo chown -R www-data:www-data /opt/aquatrack/backend/media
```

En producción, Django no sirve `MEDIA`: Nginx entrega los archivos públicos de `/media/` directamente. Las fotos de deportistas y los comprobantes de pago se sirven únicamente a través de endpoints autenticados de la API; Django responde con `X-Accel-Redirect` hacia `/protected-media/`, una location marcada como `internal` en Nginx. Los logos de club siguen siendo públicos bajo `/media/clubes/logos/`. Con `DEBUG=True`, Django sirve únicamente la media pública y bloquea igualmente `/media/deportistas/fotos/` y `/media/comprobantes/`.

El prefijo `/protected-media/` debe coincidir con `MEDIA_PROTECTED_URL` en `backend/core/settings.py`. Si se cambia en Django, actualízalo también en Nginx.

En resumen, Nginx sirve el frontend compilado desde `frontend/dist` (con fallback a `index.html`), entrega `/static/` y la media pública de `/media/` desde disco, y solo proxyfica `/api/` y `/admin/` a Gunicorn. Las fotos y los comprobantes nunca se sirven directamente: pasan por los endpoints autenticados y por la location `internal`.

Comprueba que el bloqueo funciona desde el servidor:

```bash
# Debe devolver 403/404, no la imagen.
curl -I https://tudominio.com/media/deportistas/fotos/ejemplo.jpg
curl -I https://tudominio.com/media/comprobantes/ejemplo.jpg

# Debe devolver 404: la location interna no es accesible directamente.
curl -I https://tudominio.com/protected-media/deportistas/fotos/ejemplo.jpg
```

Verifica también las cabeceras que Nginx devuelve al servir un archivo protegido vía `X-Accel-Redirect`:

```bash
curl -sD - -o /dev/null \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  https://tudominio.com/api/pagos/1/comprobante/
```

La respuesta debe incluir `200 OK`, un `Content-Type` de imagen, `Cache-Control: private, no-store` y `X-Content-Type-Options: nosniff`. El `add_header` de la location interna es necesario porque Nginx no conserva ese header cuando resuelve la redirección interna.

## 8. Por qué se usa SECURE_PROXY_SSL_HEADER

Nginx termina TLS en el puerto 443 y reenvía la solicitud a Gunicorn por HTTP a través del socket Unix. Para Django, la conexión interna parece HTTP aunque el usuario esté navegando por HTTPS.

Con `SECURE_SSL_REDIRECT=True` y sin indicar el protocolo original, Django intentaría redirigir todas las solicitudes a HTTPS, incluidas las que ya llegaron por HTTPS, provocando un bucle de redirecciones.

La configuración:

```python
SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')
```

indica a Django que confíe en `X-Forwarded-Proto` para saber si la solicitud original fue HTTPS. Por eso Nginx debe enviar:

```nginx
proxy_set_header X-Forwarded-Proto $scheme;
```

Este ajuste solo es seguro si Gunicorn no está expuesto directamente a Internet y únicamente Nginx puede enviar esa cabecera.

## 9. HSTS: cuándo subir SECURE_HSTS_SECONDS

El valor inicial es `3600` segundos (1 hora). HSTS le ordena al navegador usar HTTPS para ese dominio durante ese tiempo; si algo falla, el navegador seguirá exigiendo HTTPS hasta que expire.

Sube el valor de forma gradual:

1. Mantén `3600` mientras verificas que todo el sitio, incluidos subdominios, funciona correctamente por HTTPS.
2. Sube a `86400` (1 día) y monitorea.
3. Sube a `31536000` (1 año) cuando estés seguro de que el dominio siempre tendrá TLS válido.

No actives `SECURE_HSTS_INCLUDE_SUBDOMAINS` ni `SECURE_HSTS_PRELOAD` hasta que todos los subdominios estén permanentemente en HTTPS. Mientras estén desactivados, `check --deploy` puede mostrar advertencias `security.W005` y `security.W021`; son intencionales.

## 10. Operación habitual

Después de actualizar el código:

```bash
cd /opt/aquatrack
sudo -u www-data backend/.venv/bin/pip install -r backend/requirements.txt
cd /opt/aquatrack/backend
sudo -u www-data .venv/bin/python manage.py migrate
sudo -u www-data .venv/bin/python manage.py collectstatic --noinput
cd /opt/aquatrack/frontend
npm ci
npm run build
sudo systemctl restart aquatrack
sudo systemctl reload nginx
```

## 11. Registros (logs)

AquaTrack usa `RotatingFileHandler` para escribir los errores y eventos en un archivo fuera del repositorio. La configuración está en `backend/core/settings.py` y se controla con variables de entorno:

```dotenv
LOG_LEVEL=INFO
LOG_FILE=/var/log/aquatrack/aquatrack.log
LOG_MAX_BYTES=10485760
LOG_BACKUP_COUNT=5
```

- `LOG_LEVEL`: nivel mínimo de los logs de la aplicación (`INFO`, `WARNING`, `ERROR`, etc.).
- `LOG_FILE`: ruta absoluta fuera del repositorio. Si se omite, solo se usa la consola.
- `LOG_MAX_BYTES`: tamaño máximo de cada archivo antes de rotar. Por defecto, 10 MiB.
- `LOG_BACKUP_COUNT`: cantidad de archivos rotados que se conservan. Por defecto, 5.

Con `DEBUG=True` se escribe en consola. Con `LOG_FILE` definido se escribe también en el archivo, con rotación automática: al superar `LOG_MAX_BYTES`, el archivo actual pasa a `.1`, el `.1` a `.2`, y así hasta `LOG_BACKUP_COUNT`. Los archivos más antiguos se eliminan.

Prepara el directorio con permisos restringidos. El usuario de Gunicorn es `www-data`:

```bash
sudo install -d -o www-data -g www-data -m 750 /var/log/aquatrack
sudo install -o www-data -g www-data -m 640 /dev/null /var/log/aquatrack/aquatrack.log
```

No uses `chmod 777` ni escribas los logs dentro de `/opt/aquatrack`: el repositorio y sus archivos no deben contener logs. Tampoco compartas el archivo de logs: puede incluir direcciones de correo de intentos de login y trazas de error.

La configuración registra:

- Respuestas 5xx y excepciones no controladas mediante `django.request`.
- Fallos de login mediante `api.auth_views`, con el email y el motivo, nunca la contraseña.
- Errores de seguridad relevantes mediante `django.security`.
- Eventos y errores de la aplicación mediante el logger `api`.

No se registran contraseñas, tokens, cuerpos de peticiones ni números de cédula. Después de cambiar `LOG_*`, reinicia Gunicorn:

```bash
sudo systemctl restart aquatrack
```

## 12. Respaldos de producción

Los scripts están en `deploy/` y no asumen un servidor concreto: toda ruta y todo valor sensible se pasan por variables de entorno. Cada ejecución produce dos archivos con fecha en el nombre: un volcado lógico de MySQL (`mysqldump --single-transaction --routines --triggers --no-tablespaces`, comprimido con `gzip`) y un `tar.gz` del directorio `MEDIA_DIR`. `backup.sh` registra `OK` o `ERROR` en `BACKUP_LOG` y termina con código distinto de cero ante cualquier fallo, incluida la copia remota.

### 12.1 Instalación y permisos

Necesitas `mysql`/`mysqldump`, `gzip`, `tar`, `rsync` y `bash` en el servidor donde corra el respaldo. Crea un usuario sin login para la tarea y prepara los directorios:

```bash
sudo useradd --system --home-dir /nonexistent --shell /usr/sbin/nologin aquatrack-backup
sudo install -d -m 750 -o root -g aquatrack-backup /etc/aquatrack
sudo install -d -m 700 -o aquatrack-backup -g aquatrack-backup /var/backups/aquatrack
sudo install -d -m 750 -o www-data -g www-data /var/log/aquatrack
sudo usermod -aG www-data aquatrack-backup
```

Copia el archivo de opciones de MySQL desde una fuente segura, sin mostrar su contenido, y verifica los permisos:

```bash
sudo install -m 600 /dev/null /etc/aquatrack/mysql-backup.cnf
sudo editor /etc/aquatrack/mysql-backup.cnf
stat -c '%a %U:%G %n' /etc/aquatrack/mysql-backup.cnf
```

Contenido esperado (sustituye los marcadores por los valores reales):

```ini
[client]
user=aquatrack_backup
password=<contraseña-del-usuario-de-respaldo>
host=127.0.0.1
port=3306
```

Si el usuario de respaldo es distinto del de la aplicación, crea sus privilegios desde la consola administrativa de MySQL. La verificación necesita poder crear y borrar su base temporal:

```sql
CREATE USER 'aquatrack_backup'@'localhost' IDENTIFIED BY '<contraseña-segura>';
GRANT SELECT, SHOW VIEW, TRIGGER, EXECUTE, LOCK TABLES ON aquatrack.* TO 'aquatrack_backup'@'localhost';
GRANT ALL PRIVILEGES ON `aquatrack_verify_*`.* TO 'aquatrack_backup'@'localhost';
FLUSH PRIVILEGES;
```

Ajusta los permisos de los scripts y guarda la configuración fuera del repositorio:

```bash
sudo chmod 755 /opt/aquatrack/deploy/*.sh
sudo install -m 600 /dev/null /etc/aquatrack/backup.env
sudo editor /etc/aquatrack/backup.env
```

```dotenv
MYSQL_DEFAULTS_FILE=/etc/aquatrack/mysql-backup.cnf
MEDIA_DIR=/opt/aquatrack/backend/media
BACKUP_DIR=/var/backups/aquatrack
DB_NAME=aquatrack
KEEP_DAILY=7
KEEP_WEEKLY=4
BACKUP_LOG=/var/log/aquatrack/backup.log
```

Resumen de permisos y variables:

- `mysql-backup.cnf` y `backup.env`: `600`, propiedad del usuario de respaldo o de `root`. Los scripts rechazan el archivo de opciones si no tiene `600`.
- `BACKUP_DIR`, `daily/` y `weekly/`: `700`, propiedad del usuario de respaldo. Los archivos resultantes quedan con `600` gracias a `umask 077`.
- `BACKUP_LOG`: `600`. La salida de los scripts también va al journal de systemd o al archivo que indique cron.
- Los scripts: `755`. `MEDIA_DIR` debe ser legible por el usuario de respaldo (pertenecer al grupo `www-data` o tener permisos equivalentes).
- `MYSQL_DEFAULTS_FILE` y `MEDIA_DIR` son obligatorios. `BACKUP_DIR`, `DB_NAME`, `KEEP_DAILY`, `KEEP_WEEKLY` y `BACKUP_LOG` tienen valores por defecto y se pueden sobrescribir.
- `KEEP_DAILY` conserva las N instantáneas más recientes en `daily/` y `KEEP_WEEKLY` las M más recientes en `weekly/`. Una instantánea es el par SQL + media; la copia semanal se crea la primera vez que aparece una semana ISO nueva y se eliminan las más antiguas al superar M.
- `TARGET_DB` (para `restore.sh`) es la base destino; por defecto vale `DB_NAME`. `VERIFY_DB` y `KEY_TABLES` configuran la verificación.

Prueba manual antes de programarla:

```bash
sudo -u aquatrack-backup env \
  MYSQL_DEFAULTS_FILE=/etc/aquatrack/mysql-backup.cnf \
  MEDIA_DIR=/opt/aquatrack/backend/media \
  BACKUP_DIR=/var/backups/aquatrack \
  DB_NAME=aquatrack \
  /opt/aquatrack/deploy/backup.sh
```

### 12.2 Programación: systemd timer o cron

Instala los ejemplos de `deploy/`. El timer dispara `backup.sh` todos los días a las **02:00 de Guayaquil** (`America/Guayaquil`, UTC-5 sin horario de verano) y `Persistent=true` recupera ejecuciones perdidas si el servidor estaba apagado:

```bash
sudo install -m 644 /opt/aquatrack/deploy/aquatrack-backup.service \
                    /opt/aquatrack/deploy/aquatrack-backup.timer /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now aquatrack-backup.timer
systemctl list-timers aquatrack-backup.timer
```

Equivalente con cron para el usuario de respaldo, tomado de `deploy/crontab.example`:

```bash
sudo -u aquatrack-backup crontab /opt/aquatrack/deploy/crontab.example
```

El archivo define `CRON_TZ` y `TZ` para cubrir implementaciones de cron que usan una u otra, y luego carga `backup.env` antes de llamar al script. Si prefieres `/etc/cron.d`, agrega el campo de usuario (`aquatrack-backup`) entre la expresión horaria y el comando. No actives el timer y cron a la vez para la misma copia.

### 12.3 Copia fuera del servidor

Define `REMOTE_DEST` en `backup.env` para enviar el resultado por `rsync` sobre SSH después de generar la copia local:

```dotenv
REMOTE_DEST=backup@servidor-de-almacenamiento:/srv/respaldos/aquatrack
```

Prepara una clave SSH sin frase de paso para el usuario de respaldo, con permisos `600`, y restringe la cuenta remota a ese directorio. Usa un servidor o almacenamiento distinto del que ejecuta la aplicación: una copia en el mismo disco no protege contra fallo de hardware, cifrado por ransomware o borrado accidental. Si necesitas otro puerto, configúralo en `~/.ssh/config` del usuario de respaldo.

`rsync` se ejecuta con `--delete`: el destino refleja exactamente `BACKUP_DIR`, de modo que la rotación local también se aplica remoto. Por eso el destino debe ser un directorio dedicado exclusivamente a estos respaldos. Si no defines `REMOTE_DEST`, no se intenta copia remota y el aviso no aparece en el log.

### 12.4 Restauración

`restore.sh` solo restaura en una base **previamente creada y vacía**. Antes de tocar nada, comprueba que la base existe, que no contiene tablas y pide confirmación explícita: hay que escribir `RESTAURAR`. Sin esa entrada, o con cualquier otra respuesta, termina con código distinto de cero y no modifica la base. Nunca lo apuntes a la base de producción.

```bash
sudo mysql -e "CREATE DATABASE aquatrack_restore CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
sudo mysql -e "GRANT ALL PRIVILEGES ON aquatrack_restore.* TO 'aquatrack_backup'@'localhost';"
sudo -u aquatrack-backup env \
  MYSQL_DEFAULTS_FILE=/etc/aquatrack/mysql-backup.cnf \
  BACKUP_DIR=/var/backups/aquatrack \
  TARGET_DB=aquatrack_restore \
  /opt/aquatrack/deploy/restore.sh /var/backups/aquatrack/daily/<fecha>_<hora>
```

El argumento es opcional: acepta un directorio de instantánea o un archivo `db-*.sql.gz`; si se omite, usa el respaldo diario más reciente. Para volver a producción, detén Gunicorn, restaura en la base real y vuelve a iniciar; hazlo solo después de haber verificado la copia.

### 12.5 Verificación automática

`verify-backup.sh` toma el último respaldo, lo restaura en una base temporal (`VERIFY_DB`, distinta de `DB_NAME`), compara los conteos de las tablas clave con la base de referencia y borra la temporal al terminar, incluso si falla. Las tablas por defecto son `api_persona`, `api_usuario`, `api_club`, `api_deportista`, `api_pagohistorial`, `api_asistencia`, `api_socio`, `api_competencia` y `django_migrations`; puedes cambiar la lista con `KEY_TABLES`.

```bash
sudo -u aquatrack-backup env \
  MYSQL_DEFAULTS_FILE=/etc/aquatrack/mysql-backup.cnf \
  BACKUP_DIR=/var/backups/aquatrack \
  DB_NAME=aquatrack \
  /opt/aquatrack/deploy/verify-backup.sh
```

Prueba la restauración **una vez por semana** con este comando y **antes de cada migración o actualización importante**. Además, una vez al mes, ejecuta una restauración completa en otro entorno y comprueba que la aplicación inicia y que los archivos de `MEDIA_DIR` están presentes. Si la base de referencia cambió después del último respaldo, los conteos pueden diferir legítimamente: eso indica que la copia está desactualizada y debes generar una nueva antes de repetir la prueba.

### 12.6 Qué no se debe guardar en el repositorio

El repositorio contiene solo los scripts y los ejemplos de configuración. No subas, ni siquiera "temporalmente":

- `backend/.env`, `backend/.env.mysql`, `/etc/aquatrack/backup.env`, `/etc/aquatrack/mysql-backup.cnf`, claves SSH ni certificados.
- Volcados `.sql`/`.sql.gz`, archivos `media-*.tar.gz`, ni directorios de respaldos.
- `backend/media/`, `backend/staticfiles/`, `backend/db.sqlite3`, `respaldo-sesion-*.json` ni logs.
- `node_modules/`, `dist/` ni entornos virtuales.

`.gitignore` ya cubre varios de estos patrones, pero eso no sustituye la revisión antes de `git add`. Guarda las copias y sus credenciales fuera del árbol de trabajo, en los directorios con permisos restringidos descritos arriba.
