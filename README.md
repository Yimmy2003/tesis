# Sistema de Gestión de Nadadores - AquaTrack

## Descripción del Proyecto

Sistema web para la gestión de deportistas de alto rendimiento en la disciplina de natación. Permite administrar usuarios, deportistas, tiempos, categorías y pagos mensuales con autenticación JWT y roles de acceso.

---

## Stack Tecnológico

### Backend
- **Framework**: Django 5.x / 6.x
- **API**: Django REST Framework (DRF)
- **Base de Datos**: SQLite (desarrollo) / MySQL (producción)
- **Autenticación**: JWT (djangorestframework-simplejwt)
- **CORS**: django-cors-headers

### Frontend
- **Framework**: React 19 con TypeScript
- **Estilos**: TailwindCSS 4 (CSS-first configuration)
- **Estado y caching**: TanStack React Query 5
- **HTTP Client**: Axios
- **Routing**: React Router DOM 7
- **Build**: Vite 8

---

## Estructura del Proyecto

```
/
├── README.md
├── backend/                     # Django REST API
│   ├── manage.py
│   ├── requirements.txt
│   ├── .env                     # Variables de entorno (SECRET_KEY, DEBUG, ALLOWED_HOSTS)
│   ├── db.sqlite3               # Base de datos desarrollo
│   ├── venv/                    # Entorno virtual Python
│   ├── core/                    # Configuración Django
│   │   ├── settings.py          # Settings (DB, JWT, CORS, auth)
│   │   ├── urls.py              # Rutas raíz (/admin/, /api/)
│   │   ├── wsgi.py
│   │   └── asgi.py
│   └── api/                     # App principal
│       ├── models.py            # 6 modelos: Usuario, Deportista, Tiempo, ConfigPago, Categoria, PagoHistorial
│       ├── views.py             # ViewSets DRF + acciones personalizadas
│       ├── serializers.py       # Serializadores con validación
│       ├── urls.py              # Rutas API (router + auth endpoints)
│       ├── auth_views.py        # Login/Logout JWT
│       ├── admin.py             # Registro admin Django
│       ├── management/
│       │   └── commands/
│       │       └── create_admin.py  # Comando para crear admin inicial
│       └── migrations/
│           ├── 0001_initial.py
│           ├── 0002_usuario_fecha_ingreso.py
│           └── 0003_categoria_pagohistorial.py
│
└── frontend/                    # React SPA (Vite)
    ├── package.json
    ├── index.html
    ├── vite.config.ts           # Proxy /api -> localhost:8000
    ├── tsconfig.json
    ├── tsconfig.app.json
    ├── tsconfig.node.json
    ├── dist/                    # Build de producción
    ├── public/
    │   ├── favicon.svg
    │   └── icons.svg
    └── src/
        ├── main.tsx
        ├── App.tsx              # Routes + ProtectedRoute + QueryClient
        ├── index.css            # TailwindCSS v4
        ├── types/
        │   └── index.ts         # Interfaces TypeScript
        ├── hooks/
        │   └── useAuth.tsx      # Auth context (login/logout, localStorage)
        ├── services/
        │   └── api.ts           # Axios instance + interceptors + service objects
        └── pages/
            ├── LoginPage.tsx
            ├── DashboardPage.tsx
            ├── DeportistasPage.tsx
            ├── DeportistaFormPage.tsx
            ├── DeportistaDetailPage.tsx
            ├── TiemposPage.tsx
            ├── PagosPage.tsx
            ├── ConfigPage.tsx
            ├── UsuariosPage.tsx
            └── AgregarProfesorPage.tsx
```

---

## Modelos de Base de Datos

### Usuario (extends AbstractUser)
| Campo | Tipo | Descripción |
|-------|------|-------------|
| id | Integer | Primary Key |
| email | String | Correo único (username) |
| password | String | Hash |
| first_name | String | Nombre |
| last_name | String | Apellido |
| rol | Enum | admin / profesor |
| fecha_ingreso | Date | Nullable, fecha de ingreso |
| is_staff | Boolean | Acceso admin Django |
| is_superuser | Boolean | Super usuario |

### Deportista
| Campo | Tipo | Descripción |
|-------|------|-------------|
| id | Integer | Primary Key |
| nombre | String | |
| apellido | String | |
| fecha_nacimiento | Date | Para calcular categoría automáticamente |
| fecha_inicio_entrenamiento | DateTime | Autoasignado al crear |
| fecha_entrada_novato | DateTime | Nullable, se asigna al marcar novato |
| es_novato | Boolean | Estado novato |
| estado_pago | Boolean | Pagado / Moroso |
| ultimo_pago_fecha | DateTime | Nullable |
| ultimo_pago_monto | Decimal | Nullable |

### Tiempo
| Campo | Tipo | Descripción |
|-------|------|-------------|
| id | Integer | Primary Key |
| Deportista | ForeignKey | Relación a Deportista |
| estilo | Enum | libre / espalda / mariposa / pecho |
| tiempo_segundos | Float | Tiempo en segundos |
| fecha_registro | DateTime | Autoasignado |
| usuario | ForeignKey | Quién registró el tiempo |

### ConfigPago
| Campo | Tipo | Descripción |
|-------|------|-------------|
| id | Integer | Primary Key (singleton, id=1) |
| monto_mensual | Decimal | Monto mensual para novatos |

### Categoria
| Campo | Tipo | Descripción |
|-------|------|-------------|
| id | Integer | Primary Key |
| nombre | String | Único (ej: "13-14") |
| edad_min | Integer | Edad mínima |
| edad_max | Integer | Nullable (edad máxima, null = sin límite) |
| descripcion | String | Descripción opcional |

### PagoHistorial
| Campo | Tipo | Descripción |
|-------|------|-------------|
| id | Integer | Primary Key |
| Deportista | ForeignKey | Relación a Deportista |
| monto | Decimal | Monto pagado |
| fecha_pago | DateTime | Autoasignado |
| metodo_pago | Enum | efectivo / transferencia / tarjeta / otro |
| usuario | ForeignKey | Quién registró el pago |
| notas | Text | Notas opcionales |

---

## Roles y Permisos

| Acción | Administrador | Profesor |
|--------|---------------|----------|
| CRUD Deportistas | ✅ | ✅ (excepto eliminar) |
| Eliminar Deportista | ✅ | ❌ |
| Ver detalle Deportista (incl. tiempos) | ✅ | ✅ |
| Asignar / Quitar Novato | ✅ | ✅ |
| Registrar Tiempos | ✅ | ✅ |
| Ver Historial de Tiempos | ✅ | ✅ |
| Ver Pagos de Novatos | ✅ | ❌ |
| Registrar Pagos | ✅ | ❌ |
| Ver Historial de Pagos | ✅ | ❌ |
| Configurar Monto Mensual | ✅ | ❌ |
| CRUD Usuarios (profesores) | ✅ | ❌ |
| Ver Lista de Usuarios | ✅ | ✅ |

---

## Categorías por Edad (Automático)

| Edad | Categoría |
|------|-----------|
| < 6 | menor |
| 6 | 6 |
| 7 | 7 |
| 8 | 8 |
| 9 | 9 |
| 10 | 10 |
| 11 | 11 |
| 12 | 12 |
| 13-14 | 13-14 |
| 15-17 | 15-17 |
| 18-24 | 18-24 |
| 25+ | 25+ |

**Novato**: Categoría especial asignada manualmente por admin/profesor, independiente de la edad. Incluye control de pagos mensuales.

---

## API Endpoints

### Autenticación
```
POST /api/auth/login/       - Iniciar sesión (email + password)
POST /api/auth/logout/      - Cerrar sesión (blacklist refresh token)
```

### Deportistas
```
GET    /api/deportistas/                     - Listar todos (con paginación)
GET    /api/deportistas/?categoria=6         - Filtrar por categoría
GET    /api/deportistas/?es_novato=true      - Filtrar novatos
POST   /api/deportistas/                     - Crear Deportista
GET    /api/deportistas/{id}/                - Ver Detalle
PATCH  /api/deportistas/{id}/                - Editar
DELETE /api/deportistas/{id}/                - Eliminar (solo admin)
PATCH  /api/deportistas/{id}/novato/         - Asignar/Quitar novato (action: "asignar"|"quitar")
GET    /api/deportistas/{id}/tiempos/        - Ver tiempos (opcional ?estilo=libre)
POST   /api/deportistas/{id}/pagar/          - Registrar pago (body: monto, metodo_pago, notas)
GET    /api/deportistas/pagos_novatos/       - Lista novatos con detalle de pagos (admin)
GET    /api/deportistas/pagos_novatos_basico/- Lista novatos solo con fechas
```

### Tiempos
```
GET    /api/tiempos/                         - Listar todos
POST   /api/tiempos/                         - Registrar tiempo
GET    /api/tiempos/historial/?deportista_id= - Historial por deportista
```

### ConfigPago
```
GET    /api/config-pago/config/              - Ver configuración
PATCH  /api/config-pago/config/              - Actualizar monto mensual (admin)
```

### Pagos (Historial)
```
GET    /api/pagos/                           - Listar todos los pagos
POST   /api/pagos/                           - Crear registro de pago
GET    /api/pagos/por_deportista/?deportista_id= - Pagos de un deportista
```

### Usuarios
```
GET    /api/usuarios/                        - Listar profesores
POST   /api/usuarios/                        - Crear profesor (admin)
PATCH  /api/usuarios/{id}/                   - Editar profesor (admin)
DELETE /api/usuarios/{id}/                   - Eliminar profesor (admin)
```

---

## Páginas del Frontend

| Ruta | Descripción | Acceso |
|------|--------------|--------|
| /login | Inicio de sesión | Público |
| / | Dashboard principal | Admin / Profesor |
| /deportistas | Lista de deportistas (filtros, búsqueda) | Admin / Profesor |
| /deportistas/nuevo | Nuevo Deportista | Admin / Profesor |
| /deportistas/:id | Perfil del Deportista (info, tiempos, novato) | Admin / Profesor |
| /tiempos | Registrar tiempos con búsqueda de deportista | Admin / Profesor |
| /pagos | Gestión de pagos de novatos | Admin |
| /config | Configurar monto mensual | Admin |
| /usuarios | Lista de usuarios del sistema | Admin / Profesor |
| /agregar-profesor | Crear nuevo profesor | Admin |

---

## Cómo Ejecutar el Proyecto

### Prerrequisitos
- Python 3.10+
- Node.js 18+
- MySQL (opcional, para producción)

### Backend (Django)

```bash
# 1. Ir al directorio backend
cd backend

# 2. Crear entorno virtual (si no existe)
python3 -m venv venv
source venv/bin/activate  # Linux/Mac
# venv\Scripts\activate   # Windows

# 3. Instalar dependencias
pip install -r requirements.txt

# 4. Configurar variables de entorno
# Editar backend/.env con SECRET_KEY, DEBUG, ALLOWED_HOSTS

# 5. Ejecutar migraciones
python manage.py migrate

# 6. Crear usuario admin
python manage.py create_admin

# 7. Iniciar servidor
python manage.py runserver
```

**Usuario Admin inicial:**
- Email: `admin@aqua.com`
- Contraseña: `admin123`

### Frontend (React + Vite)

```bash
# 1. Ir al directorio frontend
cd frontend

# 2. Instalar dependencias
npm install

# 3. Iniciar desarrollo (con proxy a backend :8000)
npm run dev
```

### Production Build

```bash
cd frontend
npm run build
# Archivos estáticos en dist/
```

---

## Requisitos del Sistema

### Backend (`requirements.txt`)
```
Django>=5.0
djangorestframework>=3.14
djangorestframework-simplejwt>=5.3
mysqlclient>=2.2
python-dotenv>=1.0
django-cors-headers>=4.3
```

### Frontend (`package.json`)
```
react@^19
react-dom@^19
react-router-dom@^7
typescript~6.0
tailwindcss@^4
@tailwindcss/vite
axios@^1
@tanstack/react-query@^5
```

---

## Notas Importantes

1. **Base de datos**:
   - Desarrollo: SQLite (`backend/db.sqlite3`)
   - Producción: MySQL — instalar `mysqlclient` y configurar `DATABASES` en `backend/core/settings.py`

2. **CORS**: Habilitado para todos los orígenes en desarrollo (`CORS_ALLOW_ALL_ORIGINS = True`)

3. **JWT**:
   - Access token: 12 horas
   - Refresh token: 7 días
   - Rotación de refresh tokens con blacklist
   - Autenticación por email (no username)

4. **Roles**:
   - `admin`: Acceso total
   - `profesor`: Sin acceso a pagos ni gestión de usuarios (solo lectura de usuarios)

5. **Paginación**: Endpoint de deportistas paginado (20 por página, configurable con `?page_size=`)

6. **Categoría**: Se calcula dinámicamente desde `fecha_nacimiento` — no se almacena en DB

7. **ConfigPago**: Patrón singleton — siempre existe un solo registro (id=1)

---

## Funcionalidades Implementadas

- [x] CRUD completo de deportistas con categorización automática por edad
- [x] Registro de tiempos en 4 estilos de natación (libre, espalda, mariposa, pecho)
- [x] Designación manual de novatos con control de tiempo transcurrido
- [x] Pagos mensuales con múltiples métodos (efectivo, transferencia, tarjeta, otro)
- [x] Historial de pagos por deportista
- [x] Autenticación JWT con roles (admin / profesor)
- [x] Configuración de monto mensual
- [x] Dashboard con acceso role-based
- [x] Filtro de deportistas por categoría y estado novato
- [x] Paginación en listado de deportistas

## Pendientes

1. **Autenticación 2FA**
   - Por definir: Si se implementará

2. **Recordatorios de pago**
   - Por definir: Notificaciones automáticas

3. **Reportes y estadísticas**
   - Por definir: Progreso de tiempos, gráficas, etc.
