# Sistema de Gestión de Nadadores - AquaTrack

## Descripción del Proyecto

Sistema web para la gestión de deportistas de alto rendimiento en la disciplina de natación. Permite administrar usuarios, deportistas, tiempos, categorías y pagos mensuales.

---

## Stack Tecnológico

### Backend
- **Framework**: Django 5.x
- **API**: Django REST Framework (DRF)
- **Base de Datos**: SQLite (desarrollo) / MySQL (producción)
- **Autenticación**: JWT (JSON Web Tokens)

### Frontend
- **Framework**: React 18+ con TypeScript
- **Estilos**: TailwindCSS
- **Estado**: TanStack React Query
- **HTTP Client**: Axios
- **Build**: Vite

---

## Estructura del Proyecto

```
/
├── README.md              # Este archivo
├── backend/             # Django API
│   ├── manage.py
│   ├── core/           # Configuración Django
│   ├── api/            # App principal
│   │   ├── models.py
│   │   ├── views.py
│   │   ├── serializers.py
│   │   ├── urls.py
│   │   └── auth_views.py
│   └── venv/           # Entorno virtual Python
└── frontend/           # React App (Vite)
    ├── src/
    │   ├── pages/
    │   ├── services/
    │   ├── hooks/
    │   └── types/
    ├── dist/           # Build de producción
    └── package.json
```

---

## Modelos de Base de Datos

### Usuario (extends AbstractUser)
| Campo | Tipo | Descripción |
|-------|------|-------------|
| id | Integer | Primary Key |
| email | String | Correo único (username) |
| password | String | Hash bcrypt |
| first_name | String | Nombre |
| last_name | String | Apellido |
| rol | Enum | admin / profesor |
| is_staff | Boolean | Acceso admin |
| is_superuser | Boolean | Super usuario |

### Deportista
| Campo | Tipo | Descripción |
|-------|------|-------------|
| id | Integer | Primary Key |
| nombre | String | |
| apellido | String | |
| fecha_nacimiento | Date | Para calcular categoría |
| fecha_inicio_entrenamiento | DateTime | Cuándo comenzó (auto) |
| fecha_entrada_novato | DateTime | Nullable |
| es_novato | Boolean | Estado novato |
| estado_pago | Boolean | Pagado/Moroso |
| ultimo_pago_fecha | DateTime | Nullable |
| ultimo_pago_monto | Decimal | Nullable |

### Tiempo
| Campo | Tipo | Descripción |
|-------|------|-------------|
| id | Integer | Primary Key |
| Deportista | ForeignKey | Relación a Deportista |
| estilo | Enum | libre / espalda / mariposa / pecho |
| tiempo_segundos | Float | Tiempo en segundos |
| fecha_registro | DateTime | Auto registrado |
| usuario | ForeignKey | Quién registró |

### ConfigPago
| Campo | Tipo | Descripción |
|-------|------|-------------|
| id | Integer | Primary Key |
| monto_mensual | Decimal | Monto mensual novatos |

---

## Roles y Permisos

| Acción | Administrador | Profesor |
|--------|---------------|----------|
| CRUD Deportistas | ✅ | ✅ (crear/editar) |
| Eliminar Deportista | ✅ | ❌ |
| Asignar/Quitar Novato | ✅ | ✅ |
| Registrar Tiempos | ✅ | ✅ |
| Ver Historial Tiempos | ✅ | ✅ |
| Ver Pagos Novatos | ✅ | ❌ |
| Registrar Pagos | ✅ | ❌ |
| Configurar Pagos | ✅ | ❌ |
| CRUD Usuarios | ✅ | ❌ |

---

## Categorías por Edad (Automático)

| Edad | Categoría |
|------|-----------|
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

**NOVATO**: Categoría especial asignada manualmente por admin/profesor

### Lógica de Categoría
- Por edad: Se calcula automáticamente (fecha_nacimiento vs fecha actual)
- Novato: Asignado/removido manualmente (puede ser en cualquier momento)
- El tiempo en novato se muestra en meses/días

---

## API Endpoints

### Autenticación
```
POST /api/auth/login/     - Iniciar sesión (email + password)
POST /api/auth/logout/   - Cerrar sesión
```

### Deportistas
```
GET    /api/deportistas/                    - Listar todos
GET    /api/deportistas/?categoria=6       - Filtrar por categoría
GET    /api/deportistas/?es_novato=true     - Filtrar novatos
POST   /api/deportistas/                   - Crear Deportista
GET    /api/deportistas/{id}/              - Ver Deportista
PATCH  /api/deportistas/{id}/             - Editar Deportista
DELETE /api/deportistas/{id}/            - Eliminar Deportista
PATCH  /api/deportistas/{id}/novato/       - Asignar/Quitar novato
GET    /api/deportistas/{id}/tiempos/      - Ver tiempos Deportista
GET    /api/deportistas/pagos_novatos/     - Lista novatos con pagos (admin)
```

### Tiempos
```
GET    /api/tiempos/               - Listar todos
POST   /api/tiempos/             - Registrar tiempo
GET    /api/tiempos/historial/    - Ver historial por Deportista
```

### ConfigPago
```
GET    /api/config-pago/config/   - Ver configuración
PATCH  /api/config-pago/config/  - Editar monto mensual
```

### Usuarios (solo admin)
```
GET    /api/usuarios/           - Listar usuarios
POST   /api/usuarios/          - Crear usuario
PATCH  /api/usuarios/{id}/     - Editar usuario
DELETE /api/usuarios/{id}/    - Eliminar usuario
```

---

## Páginas del Frontend

| Ruta | Descripción | Acceso |
|------|--------------|--------|
| /login | Inicio de sesión | Público |
| / | Dashboard principal | Admin/Profesor |
| /deportistas | Lista de deportistas | Admin/Profesor |
| /deportistas/nuevo | Nuevo Deportista | Admin/Profesor |
| /deportistas/:id | Perfil Deportista | Admin/Profesor |
| /tiempos | Registrar tiempos | Admin/Profesor |
| /pagos | Pagos novatos | Admin |
| /config | Configuración sistema | Admin |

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
# o: venv\Scripts\activate  # Windows

# 3. Instalar dependencias
pip install -r requirements.txt

# 4. Ejecutar migraciones
python manage.py migrate

# 5. Crear usuario admin
python manage.py create_admin

# 6. Iniciar servidor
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

# 3. Iniciar desarrollo
npm run dev
```

### Production Build

```bash
cd frontend
npm run build
# Archivos en dist/
```

---

## Pendiente (Sin Definir)

1. **Monto mensual para categorías distintas a novato**
   - Por definir: ¿Aplican pagos a todas las categorías?

2. **Método de registro de pagos**
   - Por definir: Efectivo, transferencia, etc.

3. **Autenticación 2FA**
   - Por definir: Si se implementará

4. **Recordatorios de pago**
   - Por definir: Notificaciones automáticas

---

## Requisitos del Sistema

### Backend
```
Django>=5.0
djangorestframework>=3.14
djangorestframework-simplejwt
mysqlclient>=2.2
python-dotenv>=1.0
django-cors-headers>=4.3
```

### Frontend
```
react>=18
react-dom>=18
react-router-dom>=6
typescript>=5
tailwindcss>=3
@tailwindcss/vite
axios>=1
@tanstack/react-query>=5
```

---

## Estructura de Archivos

```
backend/
├── api/
│   ├── __init__.py
│   ├── admin.py             # Admin Django
│   ├── models.py           # Modelos: Usuario, Deportista, Tiempo, ConfigPago
│   ├── views.py           # ViewSets API
│   ├── serializers.py     # Serializadores DRF
│   ├── urls.py            # Rutas API
│   ├── auth_views.py      # Login/Logout JWT
│   └── management/
│       └── commands/
│           └── create_admin.py  # Comando crear admin
├── core/
│   ├── __init__.py
│   ├── settings.py        # Configuración Django
│   ├── urls.py           # Rutas principales
│   └── wsgi.py
├── db.sqlite3            # Base de datos (desarrollo)
├── manage.py
└── requirements.txt

frontend/
├── src/
│   ├── main.tsx
│   ├── App.tsx
│   ├── index.css         # TailwindCSS
│   ├── pages/
│   │   ├── LoginPage.tsx
│   │   ├── DashboardPage.tsx
│   │   ├── DeportistasPage.tsx
│   │   ├── DeportistaFormPage.tsx
│   │   ├── DeportistaDetailPage.tsx
│   │   ├── TiemposPage.tsx
│   │   ├── PagosPage.tsx
│   │   └── ConfigPage.tsx
│   ├── services/
│   │   └── api.ts      # Cliente API (axios)
│   ├── hooks/
│   │   └── useAuth.tsx # Auth context
│   └── types/
│       └── index.ts    # Tipos TypeScript
├── dist/                 # Build producción
├── index.html
├── vite.config.ts
├── tailwind.config.js
├── tsconfig.json
└── package.json
```

---

## Notas Importantes

1. **Base de datos**: 
   - Desarrollo: SQLite (db.sqlite3)
   - Producción: MySQL - configurar en `backend/core/settings.py`

2. **CORS**: Habilitado para todos los orígenes en desarrollo (`ALLOWED_HOSTS = ['*']`)

3. **JWT**: 
   - Access token: 12 horas
   - Refresh token: 7 días
   - Autenticación por email (no username)

4. **Roles**: 
   - `admin`: Acceso total
   - `profesor`: Sin acceso a pagos ni gestión de usuarios

---

## Contacto

Proyecto desarrollado para [Nombre del Club/Institución]