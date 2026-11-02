# Sistema de Gestión de Nadadores - AquaTrack

## Descripción del Proyecto

Sistema web para la gestión de deportistas de alto rendimiento en la disciplina de natación. Permite administrar usuarios, deportistas, clubes, socios, competencias, tiempos, asistencia, cartas de justificación y pagos mensuales con autenticación JWT y roles de acceso.

---

## Stack Tecnológico

### Backend
- **Framework**: Django 5.x / 6.x
- **API**: Django REST Framework (DRF)
- **Base de Datos**: SQLite (desarrollo) / MySQL (producción)
- **Autenticación**: JWT (djangorestframework-simplejwt)
- **CORS**: django-cors-headers
- **Rate Limiting**: django-ratelimit
- **Imágenes**: Pillow

### Frontend
- **Framework**: React 19 con TypeScript
- **Estilos**: TailwindCSS 4 (CSS-first configuration)
- **Estado y caching**: TanStack React Query 5
- **HTTP Client**: Axios
- **Routing**: React Router DOM 7
- **Charts**: Recharts
- **PDF**: html2pdf.js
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
│   ├── .env.example
│   ├── db.sqlite3               # Base de datos desarrollo
│   ├── .venv/                   # Entorno virtual Python
│   ├── media/                   # Archivos subidos (logos, fotos, comprobantes)
│   ├── core/                    # Configuración Django
│   │   ├── settings.py          # Settings (DB, JWT, CORS, auth)
│   │   ├── urls.py              # Rutas raíz (/admin/, /api/)
│   │   ├── wsgi.py
│   │   └── asgi.py
│   └── api/                     # App principal
│       ├── models.py            # 15 modelos
│       ├── views.py             # ViewSets DRF + acciones personalizadas
│       ├── serializers.py       # Serializadores con validación
│       ├── urls.py              # Rutas API (router + auth endpoints)
│       ├── auth_views.py        # Login/Logout JWT
│       ├── signals.py           # Signals para cascada de desactivación
│       ├── admin.py             # Registro admin Django
│       ├── tests.py             # Tests unitarios y de API
│       ├── management/
│       │   └── commands/
│       │       ├── create_admin.py
│       │       └── seed_clubes.py
│       └── migrations/          # 25 migraciones
│
└── frontend/                    # React SPA (Vite)
    ├── package.json
    ├── index.html
    ├── vite.config.ts           # Proxy /api -> localhost:8000
    ├── tsconfig.json
    ├── eslint.config.js
    └── src/
        ├── main.tsx
        ├── App.tsx              # Routes + ProtectedRoute + QueryClient
        ├── index.css            # TailwindCSS v4
        ├── types/index.ts       # Interfaces TypeScript (16 interfaces)
        ├── hooks/
        │   ├── useAuth.tsx      # Auth context (login/logout, localStorage)
        │   ├── useToast.tsx     # Sistema de notificaciones toast
        │   └── useStopwatch.ts  # Cronómetro de alta precisión
        ├── services/api.ts      # Axios + interceptors + 10+ service modules
        ├── utils/csv.ts         # Utilidad de exportación CSV
        ├── components/
        │   ├── Layout.tsx       # Sidebar responsive con nav role-based
        │   ├── AdminRoute.tsx   # Guard de rutas admin
        │   ├── TiempoEstadisticas.tsx
        │   ├── TiempoEvolucionChart.tsx
        │   ├── TiempoHistorialLista.tsx
        │   ├── carta/CartaPreview.tsx
        │   └── ui/              # Componentes UI reutilizables
        └── pages/               # 22 páginas
```

---

## Modelos de Base de Datos (15 modelos)

> Estado real de `api/models.py` (25 migraciones). Ve `docs/MODELO_ENTIDAD_RELACION.md` para el diagrama ER completo.

### Persona
Datos personales centralizados. Una misma Persona puede ser Deportista, Socio, o ambos a la vez.

| Campo | Tipo | Descripción |
|-------|------|-------------|
| id | Integer | Primary Key |
| cedula | String(30) | Única, nullable. Clave de detección de duplicados |
| nombre | String(100) | |
| apellido | String(100) | |
| fecha_nacimiento | Date | Usada para calcular edad y categoría |
| email | Email | Opcional |
| telefono | String(30) | Opcional |
| direccion | Text | Opcional |
| fecha_creacion | DateTime | Autoasignado |

### Usuario (extends AbstractUser)
| Campo | Tipo | Descripción |
|-------|------|-------------|
| id | Integer | Primary Key |
| username | String(150) | Único |
| email | Email | |
| password | String | Hash |
| first_name | String | Nombre |
| last_name | String | Apellido |
| rol | Enum | admin / profesor (default profesor) |
| fecha_ingreso | Date | Nullable, fecha de ingreso |

### Club
| Campo | Tipo | Descripción |
|-------|------|-------------|
| id | Integer | Primary Key |
| nombre | String(150) | Único |
| logo | ImageField | Opcional |
| descripcion | Text | Opcional |
| direccion | String(255) | Opcional |
| telefono | String(30) | Opcional |
| email | Email | Opcional |
| activo | Boolean | default True |
| es_liga_cantonal | Boolean | default False. Liga Cantonal = club especial |
| fecha_creacion | DateTime | Autoasignado |

### Deportista
Vinculado a una Persona (OneToOne, PROTECT). Pertenece a un Club (opcional).

| Campo | Tipo | Descripción |
|-------|------|-------------|
| id | Integer | Primary Key |
| persona | OneToOne → Persona | PROTECT, related_name='deportista' |
| fecha_inicio_entrenamiento | DateTime | Autoasignado |
| fecha_entrada_novato | DateTime | Nullable, se asigna al nacer novato |
| es_novato | Boolean | default True. Todo deportista nuevo es novato |
| estado_pago | Boolean | Pagado / Moroso |
| ultimo_pago_fecha | DateTime | Nullable |
| ultimo_pago_monto | Decimal | Nullable |
| activo | Boolean | default True |
| tipo_sangre | Enum | A+, A-, B+, B-, AB+, AB-, O+, O- |
| foto | ImageField | Opcional |
| observaciones_medicas | Text | Opcional |
| club | FK → Club | Nullable, SET_NULL |

> Métodos: `get_edad()`, `get_categoria()` (categorías por edad) y regla de pago novato/nadador: `pago_al_dia()`, `meses_pagados()`, `meses_adeudados()`, `meses_adeudados_count()`.

### Representante
| Campo | Tipo | Descripción |
|-------|------|-------------|
| id | Integer | Primary Key |
| deportista | FK → Deportista | CASCADE |
| tipo | Enum | legal / emergencia |
| nombre | String(100) | |
| apellido | String(100) | |
| telefono | String(30) | |
| email | Email | Opcional |
| relacion | String(100) | Parentesco |
| es_principal | Boolean | default True |

### Tiempo
| Campo | Tipo | Descripción |
|-------|------|-------------|
| id | Integer | Primary Key |
| Deportista | FK → Deportista | CASCADE |
| estilo | Enum | libre / espalda / mariposa / pecho |
| distancia | Integer | Metros, nullable |
| tiempo_segundos | Float | |
| fecha_registro | DateTime | Autoasignado |
| usuario | FK → Usuario | SET_NULL, quien registró |

### ConfigPago
| Campo | Tipo | Descripción |
|-------|------|-------------|
| id | Integer | Primary Key (singleton forzado por CheckConstraint id=1) |
| monto_mensual | Decimal | Monto mensual para novatos |

### Categoria
| Campo | Tipo | Descripción |
|-------|------|-------------|
| id | Integer | Primary Key |
| nombre | String(20) | Único (ej: "13-14") |
| edad_min | Integer | Edad mínima |
| edad_max | Integer | Nullable, null = sin límite |
| descripcion | String(100) | Opcional |

### PagoHistorial
| Campo | Tipo | Descripción |
|-------|------|-------------|
| id | Integer | Primary Key |
| Deportista | FK → Deportista | CASCADE |
| monto | Decimal | Monto pagado |
| fecha_pago | DateTime | Autoasignado |
| mes_correspondiente | Date | Mes que cubre el pago (día 1). Obligatorio (NOT NULL) |
| metodo_pago | Enum | efectivo / transferencia (default efectivo) |
| usuario | FK → Usuario | SET_NULL, quien registró |
| notas | Text | Opcional |
| numero_comprobante | String(100) | Opcional |
| comprobante_imagen | ImageField | Opcional |
| anulado | Boolean | default False. Pago con reversa contable |
| motivo_anulacion | Text | Razón de anulación |

### Asistencia
| Campo | Tipo | Descripción |
|-------|------|-------------|
| id | Integer | Primary Key |
| deportista | FK → Deportista | CASCADE |
| fecha | Date | Fecha de asistencia |
| sesion | Enum | manana / tarde / unic (default unic) |
| presente | Boolean | Asistió o no |
| observaciones | Text | Opcional |
| registrado_por | FK → Usuario | SET_NULL |
| fecha_registro | DateTime | Autoasignado |

> Único por (deportista, fecha, sesion): una sola sesión por deportista al día.

### Socio
Datos personales a través de Persona (OneToOne, PROTECT).

| Campo | Tipo | Descripción |
|-------|------|-------------|
| id | Integer | Primary Key |
| persona | OneToOne → Persona | PROTECT, related_name='socio' |
| estado | Enum | ACTIVO / INACTIVO / SUSPENDIDO / RETIRADO |
| motivo_retiro | Text | Opcional |
| fecha_registro | DateTime | Autoasignado |
| registrado_por | FK → Usuario | SET_NULL |

> Propiedades: `edad` (calculada), `es_mayor_de_edad`.

### PertenenciaSocioClub
| Campo | Tipo | Descripción |
|-------|------|-------------|
| id | Integer | Primary Key |
| socio | FK → Socio | CASCADE |
| club | FK → Club | CASCADE |
| estado | Enum | ACTIVO / INACTIVO / SUSPENDIDO / RETIRADO |
| fecha_inicio | Date | Autoasignado |
| fecha_fin | Date | Nullable (null = pertenencia activa) |

> Único por (socio, club): una sola pertenencia por club.

### SocioDeportista
| Campo | Tipo | Descripción |
|-------|------|-------------|
| id | Integer | Primary Key |
| socio | FK → PertenenciaSocioClub | CASCADE. Nota: apunta a la pertenencia, no al Socio |
| deportista | FK → Deportista | CASCADE |
| tipo_responsabilidad | Enum | PROPIO / PADRE / MADRE / ABUELO / TUTOR / OTRO |
| es_responsable_principal | Boolean | |
| fecha_asociacion | Date | Autoasignado |
| activo | Boolean | |

> Único por (socio, deportista).

### Competencia
| Campo | Tipo | Descripción |
|-------|------|-------------|
| id | Integer | Primary Key |
| nombre | String(200) | |
| descripcion | Text | Opcional |
| tipo | Enum | LOCAL / REGIONAL / NACIONAL / INTERNACIONAL |
| fecha_inicio | Date | |
| fecha_fin | Date | |
| fecha_limite_inscripcion | Date | Nullable |
| lugar | String(200) | Opcional |
| piscina | String(100) | Ej: 25m, 50m |
| estado | Enum | PROXIMA / EN_CURSO / FINALIZADA / CANCELADA |
| club_organizador | FK → Club | Nullable, SET_NULL |
| creado_por | FK → Usuario | Nullable, SET_NULL |
| fecha_creacion | DateTime | Autoasignado |

### ParticipacionCompetencia
| Campo | Tipo | Descripción |
|-------|------|-------------|
| id | Integer | Primary Key |
| competencia | FK → Competencia | CASCADE |
| deportista | FK → Deportista | CASCADE |
| prueba | String(100) | Ej: 100m libre |
| estilo | Enum | libre / espalda / mariposa / pecho / combinado |
| distancia | Integer | Metros |
| tiempo_segundos | Float | Nullable |
| posicion | Integer | Nullable |
| eliminatoria | Enum | preliminar / semifinal / final |
| completado | Boolean | |
| descalificado | Boolean | |
| motivo_descalificacion | Text | Opcional |
| registrado_por | FK → Usuario | Nullable, SET_NULL |
| fecha_registro | DateTime | Autoasignado |

> Único por (competencia, deportista, prueba, eliminatoria).

> Nota técnica: los FKs de `Tiempo` y `PagoHistorial` se declaran como `Deportista` (mayúscula) en el código; a nivel de base de datos la columna es `Deportista_id`.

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
| CRUD Clubes | ✅ | ❌ |
| Asistencia | ✅ | ✅ |
| Cartas de Justificación | ✅ | ✅ |
| CRUD Socios | ✅ | ✅ |
| CRUD Competencias | ✅ | ✅ |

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

---

## API Endpoints

### Autenticación
```
POST /api/auth/login/              - Iniciar sesión (email + password)
POST /api/auth/logout/             - Cerrar sesión (blacklist refresh token)
```

### Usuarios
```
GET    /api/usuarios/              - Listar profesores
POST   /api/usuarios/              - Crear profesor (admin)
PATCH  /api/usuarios/{id}/         - Editar profesor (admin)
DELETE /api/usuarios/{id}/         - Eliminar profesor (admin)
POST   /api/usuarios/{id}/set_novato/ - Acción personalizada
```

### Deportistas
```
GET    /api/deportistas/                        - Listar todos (paginación, 20/página)
GET    /api/deportistas/?categoria=6            - Filtrar por categoría
GET    /api/deportistas/?es_novato=true         - Filtrar novatos
GET    /api/deportistas/?activo=true            - Filtrar por estado
GET    /api/deportistas/?club=1                 - Filtrar por club
POST   /api/deportistas/                        - Crear Deportista
GET    /api/deportistas/{id}/                   - Ver Detalle
PATCH  /api/deportistas/{id}/                   - Editar
DELETE /api/deportistas/{id}/                   - Eliminar (solo admin)
PATCH  /api/deportistas/{id}/toggle_activo/     - Activar/Desactivar
PATCH  /api/deportistas/{id}/novato/            - Asignar/Quitar novato
GET    /api/deportistas/{id}/tiempos/           - Ver tiempos (opcional ?estilo=libre)
GET    /api/deportistas/{id}/tiempos-estadisticas/ - Estadísticas por estilo
POST   /api/deportistas/{id}/pagar/             - Registrar pago
GET    /api/deportistas/pagos_novatos/          - Lista novatos con pagos (admin)
GET    /api/deportistas/pagos_novatos_basico/   - Lista novatos básica
```

### Clubes
```
GET    /api/clubes/               - Listar todos (con count de deportistas)
GET    /api/clubes/?activo=true   - Filtrar por estado
GET    /api/clubes/activos/       - Solo clubes activos
POST   /api/clubes/               - Crear (admin)
GET    /api/clubes/{id}/          - Ver Detalle
PATCH  /api/clubes/{id}/          - Editar (admin)
DELETE /api/clubes/{id}/          - Eliminar (admin)
```

### Tiempos
```
GET    /api/tiempos/              - Listar todos
POST   /api/tiempos/              - Registrar tiempo
GET    /api/tiempos/historial/?deportista_id= - Historial por deportista
```

### ConfigPago
```
GET    /api/config-pago/config/   - Ver configuración
PATCH  /api/config-pago/config/   - Actualizar monto mensual (admin)
```

### Pagos (Historial)
```
GET    /api/pagos/                - Listar todos los pagos
POST   /api/pagos/                - Crear registro de pago
GET    /api/pagos/por_deportista/?deportista_id= - Pagos de un deportista
```

### Asistencias
```
GET    /api/asistencias/                              - Listar (filtros: fecha, deportista_id, sesion, fecha_desde, fecha_hasta)
POST   /api/asistencias/                              - Crear
POST   /api/asistencias/registrar_lote/               - Registro masivo
GET    /api/asistencias/estadisticas/?deportista_id=  - Estadísticas por deportista
GET    /api/asistencias/por_club_fecha/?club_id=      - Histórico por club y fecha
GET    /api/asistencias/resumen_semanal/              - Resumen semanal del dashboard
```

### Socios
```
GET    /api/socios/               - Listar (filtros: activo, buscar, club_id)
POST   /api/socios/               - Crear (con club y deportistas asociados)
GET    /api/socios/{id}/          - Ver Detalle
PATCH  /api/socios/{id}/          - Editar
DELETE /api/socios/{id}/          - Eliminar (admin)
GET    /api/socios/{id}/deportistas/ - Deportistas asociados
PATCH  /api/socios/{id}/desactivar/  - Desactivar socio
```

### Pertenencias Socio-Club
```
GET    /api/pertenencias-socio/   - Listar (filtros: socio_id, club_id)
POST   /api/pertenencias-socio/   - Crear
DELETE /api/pertenencias-socio/{id}/ - Eliminar
```

### Socio-Deportista
```
GET    /api/socio-deportista/                  - Listar (filtros: socio_id, deportista_id)
POST   /api/socio-deportista/                  - Crear vínculo
DELETE /api/socio-deportista/{id}/             - Eliminar vínculo
GET    /api/socio-deportista/por_deportista/   - Vínculos por deportista
GET    /api/socio-deportista/por_socio/        - Vínculos por socio
```

### Competencias
```
GET    /api/competencias/                      - Listar (filtros: estado, tipo)
POST   /api/competencias/                      - Crear
GET    /api/competencias/{id}/                 - Ver Detalle
PATCH  /api/competencias/{id}/                 - Editar
DELETE /api/competencias/{id}/                 - Eliminar (admin)
GET    /api/competencias/{id}/participaciones/ - Participaciones de una competencia
PATCH  /api/competencias/{id}/finalizar/       - Finalizar competencia
```

### Participaciones en Competencia
```
GET    /api/participaciones/                           - Listar (filtros: competencia_id, deportista_id)
POST   /api/participaciones/                           - Crear inscripción
DELETE /api/participaciones/{id}/                      - Eliminar
PATCH  /api/participaciones/{id}/registrar_resultado/  - Registrar resultado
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
| /deportistas/:id/editar | Editar Deportista | Admin / Profesor |
| /tiempos | Registrar tiempos con cronómetro | Admin / Profesor |
| /pagos | Gestión de pagos de novatos | Admin |
| /config | Configuración del Sistema (pestañas **Pagos** y **Horarios**) | Admin |
| /config?tab=horarios | Misma pantalla, pestaña Horarios | Admin |
| /horarios | URL antigua: redirige a `/config?tab=horarios` | Admin |
| /usuarios | Lista de usuarios del sistema | Admin / Profesor |
| /agregar-profesor | Crear nuevo profesor | Admin |
| /clubes | Lista de clubes | Admin |
| /clubes/nuevo | Nuevo club | Admin |
| /clubes/:id/editar | Editar club | Admin |
| /asistencia | Registrar asistencia | Admin / Profesor |
| /asistencia/historial | Histórico de asistencia por club | Admin / Profesor |
| /cartas | Generar cartas de justificación PDF | Admin / Profesor |
| /socios | Lista de socios | Admin / Profesor |
| /socios/nuevo | Nuevo socio | Admin / Profesor |
| /socios/:id | Detalle del socio | Admin / Profesor |
| /socios/:id/editar | Editar socio | Admin / Profesor |
| /competencias | Lista de competencias | Admin / Profesor |
| /competencias/nueva | Nueva competencia | Admin / Profesor |
| /competencias/:id | Detalle de competencia | Admin / Profesor |
| /competencias/:id/editar | Editar competencia | Admin / Profesor |

---

## Cómo Ejecutar el Proyecto

### Prerrequisitos
- Python 3.10+
- Node.js 18+

### Backend (Django)

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env  # Editar con SECRET_KEY, DEBUG, ALLOWED_HOSTS
python manage.py migrate
python manage.py create_admin
python manage.py runserver
```

> Las contraseñas de desarrollo se pasan por variable de entorno (`ADMIN_PASSWORD`, `SEED_PROFESOR_PASSWORD`) y no se reutilizan en producción.

### Frontend (React + Vite)

```bash
cd frontend
npm install
npm run dev
```

### Production Build

```bash
cd frontend
npm run build
```

---

## Requisitos del Sistema

### Backend (`requirements.txt`)
```
Django>=5.0
djangorestframework>=3.14
djangorestframework-simplejwt>=5.3
PyMySQL>=1.1
PyJWT>=2.8
python-dotenv>=1.0
django-cors-headers>=4.3
django-ratelimit>=4.1
Pillow>=10.0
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
recharts@^3
html2pdf.js@^0.14
```

---

## Notas Importantes

1. **Base de datos**: Desarrollo: SQLite | Producción: MySQL/PostgreSQL
2. **CORS**: Habilitado para todos los orígenes en desarrollo
3. **JWT**: Access token 12h, Refresh token 7d, rotación con blacklist
4. **Roles**: `admin` (acceso total) / `profesor` (sin pagos ni gestión de usuarios)
5. **Paginación**: Deportistas paginado (20/página, configurable `?page_size=`)
6. **Categoría**: Calculada dinámicamente desde `fecha_nacimiento`
7. **ConfigPago**: Patrón singleton (siempre id=1)
8. **Signals**: Cascada de desactivación socio → deportista menor sin responsables
