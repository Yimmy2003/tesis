#!/usr/bin/env bash
set -euo pipefail

# Ejecutar en el VPS como usuario con sudo. Requiere repo en /opt/aquatrack y .env configurado.
APP_DIR=/opt/aquatrack
cd "$APP_DIR"

git pull --ff-only

cd "$APP_DIR/backend"
./.venv/bin/pip install -r requirements.txt
./.venv/bin/python manage.py migrate --noinput
./.venv/bin/python manage.py collectstatic --noinput
./.venv/bin/python manage.py check

cd "$APP_DIR/frontend"
npm ci
npm run build

sudo systemctl restart gunicorn
sudo systemctl reload nginx

echo "Deploy OK"
