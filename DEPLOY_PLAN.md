# Plan de Despliegue - AquaTrack (Piscina Privada)
**Repositorio:** https://github.com/Yimmy2003/tesis
**Commit actual:** 99d6dc6
**Fecha:** $(date)

---

## Estado del Proyecto
- ✅ Backend tests: 163/163 passing
- ✅ Frontend build + lint: OK
- ✅ Arquitectura: **VPS + Tailscale (sin dominio público)**
- ✅ Repo actualizado con fixes de lint, tipos y hooks

---

## Arquitectura de Despliegue

```
[Tu PC/Móvil] ──Tailscale──► [VPS: 100.64.x.x] ──Nginx/Gunicorn──► AquaTrack
```

| Componente | Tecnología |
|------------|------------|
| Servidor | VPS (Hetzner CX22 ~€4.5/mes) |
| OS | Ubuntu 24.04 LTS |
| VPN | Tailscale (gratis, certs TLS automáticos) |
| Web Server | Nginx + Gunicorn (systemd) |
| Base de Datos | MySQL 8 (utf8mb4) |
| Backend | Django 6 + DRF + JWT |
| Frontend | React 19 + Vite (build estático) |

---

## Credenciales a Generar ANTES de Empezar

| Variable | Comando / Dónde |
|----------|-----------------|
| `SECRET_KEY` | `.venv/bin/python -c "from django.core.management.utils import get_random_secret_key; print(get_random_secret_key())"` |
| `DB_PASSWORD_SEGURA` | MySQL user `aquatrack` |
| `ADMIN_PASSWORD` | Django admin (create_admin) |
| `BACKUP_PASSWORD` | MySQL backup user (opcional) |

---

## Pasos de Despliegue (Orden Exacto)

### 1. Crear VPS (Hetzner Cloud)
- Cuenta: https://hetzner.cloud
- Server: Ubuntu 24.04, CX22 (2 vCPU, 4GB, 40GB SSD), SSH key (ed25519)
- **Anota IP pública**: `123.45.67.89`

### 2. SSH Inicial + Hardening
```bash
ssh root@123.45.67.89
adduser aquatrack --gecos "" --disabled-password
usermod -aG sudo aquatrack
su - aquatrack
mkdir -p ~/.ssh && chmod 700 ~/.ssh
# Copia tu ~/.ssh/id_ed25519.pub local a ~/.ssh/authorized_keys
chmod 600 ~/.ssh/authorized_keys
```

### 3. Dependencias Base
```bash
sudo apt update && sudo apt install -y python3-venv python3-pip nginx nodejs npm \
  python3-dev default-libmysqlclient-dev pkg-config build-essential \
  certbot python3-certbot-nginx ufw fail2ban
sudo ufw allow OpenSSH && sudo ufw allow 'Nginx Full' && sudo ufw enable
```

### 4. MySQL
```bash
sudo apt install -y mysql-server
sudo mysql_secure_installation
sudo mysql -e "
CREATE DATABASE aquatrack CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'aquatrack'@'localhost' IDENTIFIED BY 'DB_PASSWORD_SEGURA';
GRANT ALL PRIVILEGES ON aquatrack.* TO 'aquatrack'@'localhost';
GRANT ALL PRIVILEGES ON \`test_aquatrack\`.* TO 'aquatrack'@'localhost';
FLUSH PRIVILEGES;
"
```

### 5. Clonar + Instalar
```bash
sudo mkdir -p /opt/aquatrack && sudo chown -R aquatrack:aquatrack /opt/aquatrack
cd /opt/aquatrack && git clone https://github.com/Yimmy2003/tesis.git .
cd backend && python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
cd ../frontend && npm ci && npm run build
```

### 6. `.env` Producción
```bash
cd /opt/aquatrack/backend && cp .env.example .env && chmod 600 .env
# Genera SECRET_KEY:
.venv/bin/python -c "from django.core.management.utils import get_random_secret_key; print(get_random_secret_key())"
```

**Edita `.env` con valores reales:**
```dotenv
SECRET_KEY=tu-secret-key-generada
DEBUG=False
ALLOWED_HOSTS=100.64.x.x,aquatrack.tunombre.ts.net,localhost
CORS_ALLOWED_ORIGINS=https://100.64.x.x,https://aquatrack.tunombre.ts.net
CSRF_TRUSTED_ORIGINS=https://100.64.x.x,https://aquatrack.tunombre.ts.net
DB_ENGINE=django.db.backends.mysql
DB_NAME=aquatrack
DB_USER=aquatrack
DB_PASSWORD=DB_PASSWORD_SEGURA
DB_HOST=localhost
DB_PORT=3306
LOG_FILE=/var/log/aquatrack/aquatrack.log
SECURE_HSTS_SECONDS=3600
```

### 7. Migraciones + Admin + Static
```bash
cd /opt/aquatrack/backend
sudo -u www-data .venv/bin/python manage.py migrate
sudo -u www-data env ADMIN_PASSWORD='ADMIN_PASS' ADMIN_EMAIL='admin@local' .venv/bin/python manage.py create_admin
sudo -u www-data .venv/bin/python manage.py collectstatic --noinput
sudo -u www-data .venv/bin/python manage.py check --deploy
```

### 8. Tailscale en Server
```bash
curl -fsSL https://tailscale.com/install.sh | sh
tailscale up
# Autentica en la URL que te da
tailscale ip -4  # Anota: 100.64.x.x
tailscale cert 100.64.x.x  # Genera certs TLS
```

### 9. Systemd (Gunicorn)
```bash
sudo cp /opt/aquatrack/deploy/aquatrack.service /etc/systemd/system/
sudo systemctl daemon-reload && sudo systemctl enable --now aquatrack
sudo systemctl status aquatrack
```

### 10. Nginx + Certs Tailscale
```bash
sudo cp /opt/aquatrack/deploy/nginx.example /etc/nginx/sites-available/aquatrack
# Edita server_name 100.64.x.x aquatrack.tunombre.ts.net;
# ssl_certificate /var/lib/tailscale/certs/100.64.x.x.crt;
# ssl_certificate_key /var/lib/tailscale/certs/100.64.x.x.key;
sudo ln -s /etc/nginx/sites-available/aquatrack /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx
```

### 11. Firewall Solo Tailscale
```bash
sudo ufw allow in on tailscale0
sudo ufw allow 22/tcp
sudo ufw enable
```

### 12. Tailscale en Tus Dispositivos
- https://tailscale.com/download → instala en PC/móvil
- Mismo login → ya ves el server

### 13. Acceso Final
```
https://aquatrack.tunombre.ts.net
https://100.64.x.x
```

---

## Archivos Clave en el Repo (Copiar/Editar)

| Archivo | Uso |
|---------|-----|
| `DEPLOY.md` | Guía completa original |
| `deploy/aquatrack.service` | systemd Gunicorn |
| `deploy/nginx.example` | Configuración Nginx |
| `deploy/backup.sh`, `restore.sh`, `verify-backup.sh`, `_common.sh` | Backups |
| `deploy/aquatrack-backup.service/timer` | Timer backups automáticos |

---

## Costos Estimados

| Item | Costo Mensual |
|------|---------------|
| VPS Hetzner CX22 | €4.51 |
| Tailscale | Gratis (plan personal) |
| **Total** | **~€4.50/mes** |

---

## Próxima Sesión (Mañana)
1. Pasar IP pública del VPS
2. Ejecutar **Sesión 1**: SSH + deps + MySQL + clone + `.env`
3. Continuar en orden

---

## Verificación Post-Despliegue
- [ ] HTTPS abre en `https://aquatrack.tunombre.ts.net`
- [ ] Login admin funciona
- [ ] CRUD deportistas/clubes/socios/competencias
- [ ] Media protegida (fotos/comprobantes) no accesible directo
- [ ] Backups corren (timer activo)
- [ ] Logs rotan en `/var/log/aquatrack/`
- [ ] `check --deploy` limpio

---

*Generado automáticamente - Guardar este archivo para referencia mañana*