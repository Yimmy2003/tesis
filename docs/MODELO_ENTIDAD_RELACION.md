# Modelo de Entidad Relación — AquaTrack

> Generado desde el código fuente actual (`api/models.py`).
> Cubre los **15 modelos** y las **25 migraciones** actuales del proyecto.
> Última verificación: 2026-09-17.

---

## 1. Diagrama ER (Mermaid)

```mermaid
erDiagram
    PERSONA {
        int id PK
        varchar cedula UK "nullable, max 30"
        varchar nombre "max 100"
        varchar apellido "max 100"
        date fecha_nacimiento
        email email "blank"
        varchar telefono "max 30, blank"
        text direccion "blank"
        datetime fecha_creacion "auto_now_add"
    }

    USUARIO {
        int id PK
        varchar username UK
        varchar email
        varchar rol "admin | profesor"
        date fecha_ingreso "nullable"
    }

    CLUB {
        int id PK
        varchar nombre UK "max 150"
        image logo "nullable"
        text descripcion "blank"
        varchar direccion "max 255, blank"
        varchar telefono "max 30, blank"
        email email "blank"
        boolean activo "default True"
        boolean es_liga_cantonal "default False"
        datetime fecha_creacion "auto_now_add"
    }

    DEPORTISTA {
        int id PK
        int persona_id FK "OneToOne → Persona, PROTECT"
        datetime fecha_inicio_entrenamiento "auto_now_add"
        datetime fecha_entrada_novato "nullable"
        boolean es_novato "default True"
        boolean estado_pago "default False"
        datetime ultimo_pago_fecha "nullable"
        decimal ultimo_pago_monto "nullable"
        boolean activo "default True"
        varchar tipo_sangre "max 5, choices, blank"
        image foto "nullable"
        text observaciones_medicas "blank"
        int club_id FK "nullable, SET_NULL → Club"
    }

    REPRESENTANTE {
        int id PK
        int deportista_id FK "CASCADE → Deportista"
        varchar tipo "legal | emergencia"
        varchar nombre "max 100"
        varchar apellido "max 100"
        varchar telefono "max 30"
        email email "blank"
        varchar relacion "max 100"
        boolean es_principal "default True"
    }

    TIEMPO {
        int id PK
        int deportista_id FK "CASCADE → Deportista"
        varchar estilo "libre|espalda|mariposa|pecho"
        int distancia "nullable"
        float tiempo_segundos
        datetime fecha_registro "auto_now_add"
        int usuario_id FK "nullable, SET_NULL → Usuario"
    }

    CONFIG_PAGO {
        int id PK "singleton: id=1 (CheckConstraint)"
        decimal monto_mensual "default 0"
    }

    CATEGORIA {
        int id PK
        varchar nombre UK "max 20"
        int edad_min
        int edad_max "nullable"
        varchar descripcion "max 100, blank"
    }

    PAGO_HISTORIAL {
        int id PK
        int deportista_id FK "CASCADE → Deportista"
        decimal monto
        datetime fecha_pago "auto_now_add"
        date mes_correspondiente "día 1 del mes que cubre"
        varchar metodo_pago "efectivo | transferencia"
        int usuario_id FK "nullable, SET_NULL → Usuario"
        text notas "blank"
        varchar numero_comprobante "max 100, blank"
        image comprobante_imagen "nullable"
        boolean anulado "default False"
        text motivo_anulacion "blank"
    }

    ASISTENCIA {
        int id PK
        int deportista_id FK "CASCADE → Deportista"
        date fecha
        varchar sesion "manana|tarde|unic"
        boolean presente "default False"
        text observaciones "blank"
        int registrado_por_id FK "nullable, SET_NULL → Usuario"
        datetime fecha_registro "auto_now_add"
    }

    SOCIO {
        int id PK
        int persona_id FK "OneToOne → Persona, PROTECT"
        varchar estado "ACTIVO|INACTIVO|SUSPENDIDO|RETIRADO"
        text motivo_retiro "blank"
        datetime fecha_registro "auto_now_add"
        int registrado_por_id FK "nullable, SET_NULL → Usuario"
    }

    PERTENENCIA_SOCIO_CLUB {
        int id PK
        int socio_id FK "CASCADE → Socio"
        int club_id FK "CASCADE → Club"
        varchar estado "ACTIVO|INACTIVO|SUSPENDIDO|RETIRADO"
        date fecha_inicio "auto_now_add"
        date fecha_fin "nullable"
    }

    SOCIO_DEPORTISTA {
        int id PK
        int socio_id FK "CASCADE → PertenenciaSocioClub"
        int deportista_id FK "CASCADE → Deportista"
        varchar tipo_responsabilidad "PROPIO|PADRE|MADRE|ABUELO|TUTOR|OTRO"
        boolean es_responsable_principal "default False"
        date fecha_asociacion "auto_now_add"
        boolean activo "default True"
    }

    COMPETENCIA {
        int id PK
        varchar nombre "max 200"
        text descripcion "blank"
        varchar tipo "LOCAL|REGIONAL|NACIONAL|INTERNACIONAL"
        date fecha_inicio
        date fecha_fin
        date fecha_limite_inscripcion "nullable"
        varchar lugar "max 200, blank"
        varchar piscina "max 100, blank"
        varchar estado "PROXIMA|EN_CURSO|FINALIZADA|CANCELADA"
        int club_organizador_id FK "nullable, SET_NULL → Club"
        int creado_por_id FK "nullable, SET_NULL → Usuario"
        datetime fecha_creacion "auto_now_add"
    }

    PARTICIPACION_COMPETENCIA {
        int id PK
        int competencia_id FK "CASCADE → Competencia"
        int deportista_id FK "CASCADE → Deportista"
        varchar prueba "max 100"
        varchar estilo "libre|espalda|mariposa|pecho|combinado"
        int distancia "positive int, meters"
        float tiempo_segundos "nullable"
        int posicion "nullable"
        varchar eliminatoria "preliminar|semifinal|final"
        boolean completado "default False"
        boolean descalificado "default False"
        text motivo_descalificacion "blank"
        int registrado_por_id FK "nullable, SET_NULL → Usuario"
        datetime fecha_registro "auto_now_add"
    }

    PERSONA ||--o| DEPORTISTA : "OneToOne, PROTECT"
    PERSONA ||--o| SOCIO : "OneToOne, PROTECT"
    CLUB ||--o{ DEPORTISTA : "1:N, SET_NULL (club)"
    CLUB ||--o{ PERTENENCIA_SOCIO_CLUB : "CASCADE"
    DEPORTISTA ||--o{ REPRESENTANTE : "CASCADE"
    DEPORTISTA ||--o{ TIEMPO : "CASCADE"
    DEPORTISTA ||--o{ PAGO_HISTORIAL : "CASCADE"
    DEPORTISTA ||--o{ ASISTENCIA : "CASCADE"
    DEPORTISTA ||--o{ SOCIO_DEPORTISTA : "CASCADE"
    DEPORTISTA ||--o{ PARTICIPACION_COMPETENCIA : "CASCADE"
    USUARIO ||--o{ TIEMPO : "SET_NULL (usuario)"
    USUARIO ||--o{ PAGO_HISTORIAL : "SET_NULL (usuario)"
    USUARIO ||--o{ ASISTENCIA : "SET_NULL (registrado_por)"
    USUARIO ||--o{ SOCIO : "SET_NULL (registrado_por)"
    USUARIO ||--o{ COMPETENCIA : "SET_NULL (creado_por)"
    USUARIO ||--o{ PARTICIPACION_COMPETENCIA : "SET_NULL (registrado_por)"
    CLUB ||--o{ COMPETENCIA : "SET_NULL (club_organizador)"
    SOCIO ||--o{ PERTENENCIA_SOCIO_CLUB : "CASCADE"
    PERTENENCIA_SOCIO_CLUB ||--o{ SOCIO_DEPORTISTA : "CASCADE"
    COMPETENCIA ||--o{ PARTICIPACION_COMPETENCIA : "CASCADE"
```

---

## 2. Campos por entidad

### Persona

Modelo unificado que centraliza los datos personales de Deportistas y Socios.
Una misma Persona puede ser simultáneamente Deportista y Socio (vinculación `PROPIO`).

| Campo | Tipo | Obligatorio | Descripción |
|-------|------|-------------|-------------|
| `id` | AutoField | sí | PK automática |
| `cedula` | CharField(30) | no | Número de identificación. `unique=True`, `null=True`, `blank=True`. Se usa como clave de detección de duplicados. |
| `nombre` | CharField(100) | sí | Nombre de la persona |
| `apellido` | CharField(100) | sí | Apellido de la persona |
| `fecha_nacimiento` | DateField | sí | Fecha de nacimiento (usada para calcular edad y categoría) |
| `email` | EmailField | no | `blank=True`, `default=''` |
| `telefono` | CharField(30) | no | `blank=True`, `default=''` |
| `direccion` | TextField | no | `blank=True`, `default=''` |
| `fecha_creacion` | DateTimeField | sí | `auto_now_add=True` |

**Meta:** `ordering = ['apellido', 'nombre']`

### Usuario

Extiende `AbstractUser`. Agrega rol y fecha de ingreso.

| Campo | Tipo | Obligatorio | Descripción |
|-------|------|-------------|-------------|
| `id` | AutoField | sí | PK heredada de AbstractUser |
| `username` | CharField(150) | sí | Unique, heredado de AbstractUser |
| `email` | EmailField | no | Heredado de AbstractUser |
| `rol` | CharField(20) | sí | `choices: admin \| profesor`. Default: `profesor` |
| `fecha_ingreso` | DateField | no | `null=True`, `blank=True` |

### Club

| Campo | Tipo | Obligatorio | Descripción |
|-------|------|-------------|-------------|
| `id` | AutoField | sí | PK |
| `nombre` | CharField(150) | sí | `unique=True` |
| `logo` | ImageField | no | `upload_to='clubes/logos/'`, `blank=True`, `null=True` |
| `descripcion` | TextField | no | `blank=True`, `default=''` |
| `direccion` | CharField(255) | no | `blank=True`, `default=''` |
| `telefono` | CharField(30) | no | `blank=True`, `default=''` |
| `email` | EmailField | no | `blank=True`, `default=''` |
| `activo` | BooleanField | sí | `default=True` |
| `es_liga_cantonal` | BooleanField | no | `default=False`. Marca el club como Liga Cantonal (club especial). |
| `fecha_creacion` | DateTimeField | sí | `auto_now_add=True` |

**Meta:** `ordering = ['nombre']`

### Deportista

Registro deportivo vinculado a una Persona. Un Deportista puede pertenecer a un Club (opcional).

| Campo | Tipo | Obligatorio | Descripción |
|-------|------|-------------|-------------|
| `id` | AutoField | sí | PK |
| `persona_id` | OneToOneField → Persona | sí | `on_delete=PROTECT`. `related_name='deportista'` |
| `fecha_inicio_entrenamiento` | DateTimeField | sí | `auto_now_add=True` |
| `fecha_entrada_novato` | DateTimeField | no | `null=True`, `blank=True` |
| `es_novato` | BooleanField | sí | `default=True`. Todo deportista nuevo se crea como novato |
| `estado_pago` | BooleanField | sí | `default=False` |
| `ultimo_pago_fecha` | DateTimeField | no | `null=True`, `blank=True` |
| `ultimo_pago_monto` | DecimalField(10,2) | no | `null=True`, `blank=True` |
| `activo` | BooleanField | sí | `default=True` |
| `tipo_sangre` | CharField(5) | no | `choices: A+\|A-\|B+\|B-\|AB+\|AB-\|O+\|O-`. `blank=True`, `default=''` |
| `foto` | ImageField | no | `upload_to='deportistas/fotos/'`, `blank=True`, `null=True` |
| `observaciones_medicas` | TextField | no | `blank=True`, `default=''` |
| `club_id` | ForeignKey → Club | no | `on_delete=SET_NULL`, `null=True`, `blank=True`. `related_name='deportistas'` |

**Propiedades y métodos:** `get_edad()`, `get_categoria()` (retorna: `'menor'`, `'6'`–`'12'`, `'13-14'`, `'15-17'`, `'18-24'`, `'25+'`), `pago_al_dia()`, `meses_pagados()`, `meses_adeudados()`, `meses_adeudados_count()` (ver § 3.6).

### Representante

Contacto legal o de emergencia asociado a un Deportista (menor de edad generalmente).

| Campo | Tipo | Obligatorio | Descripción |
|-------|------|-------------|-------------|
| `id` | AutoField | sí | PK |
| `deportista_id` | ForeignKey → Deportista | sí | `on_delete=CASCADE`. `related_name='representantes'` |
| `tipo` | CharField(20) | sí | `choices: legal \| emergencia` |
| `nombre` | CharField(100) | sí | Nombre del representante |
| `apellido` | CharField(100) | sí | Apellido del representante |
| `telefono` | CharField(30) | sí | Teléfono de contacto |
| `email` | EmailField | no | `blank=True`, `default=''` |
| `relacion` | CharField(100) | sí | Parentesco o relación con el deportista |
| `es_principal` | BooleanField | sí | `default=True` |

**Meta:** `ordering = ['es_principal']`

### Tiempo

Registro de tiempos de nado de un Deportista.

| Campo | Tipo | Obligatorio | Descripción |
|-------|------|-------------|-------------|
| `id` | AutoField | sí | PK |
| `deportista_id` | ForeignKey → Deportista | sí | `on_delete=CASCADE`. `related_name='tiempos'` |
| `estilo` | CharField(20) | sí | `choices: libre \| espalda \| mariposa \| pecho` |
| `distancia` | IntegerField | no | `null=True`, `blank=True` (metros) |
| `tiempo_segundos` | FloatField | sí | Tiempo en segundos |
| `fecha_registro` | DateTimeField | sí | `auto_now_add=True` |
| `usuario_id` | ForeignKey → Usuario | no | `on_delete=SET_NULL`, `null=True`. Quien registró |

**Meta:** `get_latest_by = 'fecha_registro'`

### ConfigPago

Configuración del monto mensual de pago de los novatos. **Singleton forzado** en la BD mediante `CheckConstraint configpago_singleton` (`id=1`).

| Campo | Tipo | Obligatorio | Descripción |
|-------|------|-------------|-------------|
| `id` | AutoField | sí | PK |
| `monto_mensual` | DecimalField(10,2) | sí | `default=0` |

### Categoria

Definición de categorías por rango de edad.

| Campo | Tipo | Obligatorio | Descripción |
|-------|------|-------------|-------------|
| `id` | AutoField | sí | PK |
| `nombre` | CharField(20) | sí | `unique=True` |
| `edad_min` | IntegerField | sí | Edad mínima del rango |
| `edad_max` | IntegerField | no | `null=True`, `blank=True`. None = sin límite superior |
| `descripcion` | CharField(100) | no | `blank=True` |

**Meta:** `ordering = ['edad_min']`

### PagoHistorial

Registro de pagos realizados por un Deportista.

| Campo | Tipo | Obligatorio | Descripción |
|-------|------|-------------|-------------|
| `id` | AutoField | sí | PK |
| `deportista_id` | ForeignKey → Deportista | sí | `on_delete=CASCADE`. `related_name='pagos'` |
| `monto` | DecimalField(10,2) | sí | Monto pagado |
| `fecha_pago` | DateTimeField | sí | `auto_now_add=True` |
| `mes_correspondiente` | DateField | sí | Mes que cubre el pago (día siempre 1). Obligatorio (`NOT NULL` en BD). |
| `metodo_pago` | CharField(20) | sí | `choices: efectivo \| transferencia`. Default: `efectivo` |
| `usuario_id` | ForeignKey → Usuario | no | `on_delete=SET_NULL`, `null=True`. Quien registró |
| `notas` | TextField | no | `blank=True` |
| `numero_comprobante` | CharField(100) | no | `blank=True` |
| `comprobante_imagen` | ImageField | no | `upload_to='comprobantes/'`, `blank=True`, `null=True` |
| `anulado` | BooleanField | sí | `default=False`. Marca el pago anulado (con reversa contable en `estado_pago` del Deportista) |
| `motivo_anulacion` | TextField | no | `blank=True`, `default=''`. Razón de la anulación |

**Meta:** `ordering = ['-fecha_pago']`

### Asistencia

Registro diario de asistencia de Deportistas a sesiones de entrenamiento.

| Campo | Tipo | Obligatorio | Descripción |
|-------|------|-------------|-------------|
| `id` | AutoField | sí | PK |
| `deportista_id` | ForeignKey → Deportista | sí | `on_delete=CASCADE`. `related_name='asistencias'` |
| `fecha` | DateField | sí | Fecha de la asistencia |
| `sesion` | CharField(10) | sí | `choices: manana \| tarde \| unic`. Default: `unic` |
| `presente` | BooleanField | sí | `default=False` |
| `observaciones` | TextField | no | `blank=True`, `default=''` |
| `registrado_por_id` | ForeignKey → Usuario | no | `on_delete=SET_NULL`, `null=True`, `blank=True` |
| `fecha_registro` | DateTimeField | sí | `auto_now_add=True` |

**Meta:** `ordering = ['-fecha', 'deportista__persona__apellido']`
**unique_together:** `(deportista, fecha, sesion)` — No se puede registrar la misma sesión dos veces para el mismo deportista.

### Socio

Registro de socio del club, vinculado a una Persona.

| Campo | Tipo | Obligatorio | Descripción |
|-------|------|-------------|-------------|
| `id` | AutoField | sí | PK |
| `persona_id` | OneToOneField → Persona | sí | `on_delete=PROTECT`. `related_name='socio'` |
| `estado` | CharField(15) | sí | `choices: ACTIVO \| INACTIVO \| SUSPENDIDO \| RETIRADO`. Default: `ACTIVO` |
| `motivo_retiro` | TextField | no | `blank=True`, `default=''` |
| `fecha_registro` | DateTimeField | sí | `auto_now_add=True` |
| `registrado_por_id` | ForeignKey → Usuario | no | `on_delete=SET_NULL`, `null=True`, `blank=True` |

**Propiedades:** `edad` (calculada), `es_mayor_de_edad` (bool)

**Meta:** `ordering = ['persona__apellido', 'persona__nombre']`

### PertenenciaSocioClub

Vincula un Socio con un Club. Un Socio puede pertenecer a múltiples clubs en momentos distintos, pero solo una pertenencia activa por club (`unique_together`).

| Campo | Tipo | Obligatorio | Descripción |
|-------|------|-------------|-------------|
| `id` | AutoField | sí | PK |
| `socio_id` | ForeignKey → Socio | sí | `on_delete=CASCADE`. `related_name='pertenencias'` |
| `club_id` | ForeignKey → Club | sí | `on_delete=CASCADE`. `related_name='socios_pertenencia'` |
| `estado` | CharField(15) | sí | `choices: ACTIVO \| INACTIVO \| SUSPENDIDO \| RETIRADO`. Default: `ACTIVO` |
| `fecha_inicio` | DateField | sí | `auto_now_add=True` |
| `fecha_fin` | DateField | no | `null=True`, `blank=True`. Null = pertenencia activa |

**unique_together:** `(socio, club)` — Un socio solo puede tener una pertenencia por club.

### SocioDeportista

Vincula un Deportista con la pertenencia de un Socio a un Club. Define quién es responsable del deportista.

| Campo | Tipo | Obligatorio | Descripción |
|-------|------|-------------|-------------|
| `id` | AutoField | sí | PK |
| `socio_id` | ForeignKey → PertenenciaSocioClub | sí | `on_delete=CASCADE`. `related_name='deportistas_asociados'` |
| `deportista_id` | ForeignKey → Deportista | sí | `on_delete=CASCADE`. `related_name='socios_responsables'` |
| `tipo_responsabilidad` | CharField(15) | sí | `choices: PROPIO \| PADRE \| MADRE \| ABUELO \| TUTOR \| OTRO` |
| `es_responsable_principal` | BooleanField | sí | `default=False` |
| `fecha_asociacion` | DateField | sí | `auto_now_add=True` |
| `activo` | BooleanField | sí | `default=True` |

**unique_together:** `(socio, deportista)` — Un Deportista solo puede estar vinculado una vez a la misma pertenencia Socio-Club.

### Competencia

Evento deportivo al que pueden inscribirse Deportistas.

| Campo | Tipo | Obligatorio | Descripción |
|-------|------|-------------|-------------|
| `id` | AutoField | sí | PK |
| `nombre` | CharField(200) | sí | Nombre de la competencia |
| `descripcion` | TextField | no | `blank=True`, `default=''` |
| `tipo` | CharField(20) | sí | `choices: LOCAL \| REGIONAL \| NACIONAL \| INTERNACIONAL` |
| `fecha_inicio` | DateField | sí | Fecha de inicio |
| `fecha_fin` | DateField | sí | Fecha de finalización |
| `fecha_limite_inscripcion` | DateField | no | `null=True`, `blank=True` |
| `lugar` | CharField(200) | no | `blank=True`, `default=''` |
| `piscina` | CharField(100) | no | Descripción de la piscina (ej: 25m, 50m). `blank=True` |
| `estado` | CharField(15) | sí | `choices: PROXIMA \| EN_CURSO \| FINALIZADA \| CANCELADA`. Default: `PROXIMA` |
| `club_organizador_id` | ForeignKey → Club | no | `on_delete=SET_NULL`, `null=True`, `blank=True`. `related_name='competencias_organizadas'` |
| `creado_por_id` | ForeignKey → Usuario | no | `on_delete=SET_NULL`, `null=True`, `blank=True` |
| `fecha_creacion` | DateTimeField | sí | `auto_now_add=True` |

**Meta:** `ordering = ['-fecha_inicio']`

### ParticipacionCompetencia

Registro de la participación de un Deportista en una prueba de una Competencia.

| Campo | Tipo | Obligatorio | Descripción |
|-------|------|-------------|-------------|
| `id` | AutoField | sí | PK |
| `competencia_id` | ForeignKey → Competencia | sí | `on_delete=CASCADE`. `related_name='participaciones'` |
| `deportista_id` | ForeignKey → Deportista | sí | `on_delete=CASCADE`. `related_name='participaciones'` |
| `prueba` | CharField(100) | sí | Nombre de la prueba (ej: 100m libre, 200m espalda) |
| `estilo` | CharField(20) | sí | `choices: libre \| espalda \| mariposa \| pecho \| combinado` |
| `distancia` | PositiveIntegerField | sí | Distancia en metros |
| `tiempo_segundos` | FloatField | no | `null=True`, `blank=True`. Tiempo registrado |
| `posicion` | PositiveIntegerField | no | `null=True`, `blank=True`. Posición final |
| `eliminatoria` | CharField(15) | sí | `choices: preliminar \| semifinal \| final`. Default: `preliminar` |
| `completado` | BooleanField | sí | `default=False` |
| `descalificado` | BooleanField | sí | `default=False` |
| `motivo_descalificacion` | TextField | no | `blank=True`, `default=''` |
| `registrado_por_id` | ForeignKey → Usuario | no | `on_delete=SET_NULL`, `null=True`, `blank=True` |
| `fecha_registro` | DateTimeField | sí | `auto_now_add=True` |

**unique_together:** `(competencia, deportista, prueba, eliminatoria)` — Un Deportista solo puede tener una participación por prueba por eliminatoria en una competencia.

**Meta:** `ordering = ['competencia', 'deportista', 'prueba']`

---

## 3. Historial de decisiones de diseño

### 3.1 Introducción del modelo Persona

**Problema:** Originalmente, tanto `Socio` como `Deportista` almacenaban directamente los datos personales (nombre, cédula, fecha de nacimiento, etc.). Cuando una misma persona era simultáneamente Socio y Deportista, sus datos se duplicaban, creando riesgo de inconsistencias (nombre escrito distinto, cédula diferente, etc.).

**Solución:** Se extrajo un modelo `Persona` unificado al que tanto `Socio` como `Deportista` apuntan mediante `OneToOneField`. Ahora una sola Persona puede ser Deportista, Socio, o ambos al mismo tiempo, sin duplicar datos.

### 3.2 Relación PROTECT en Persona → Socio/Deportista

**Decisión:** Se usa `on_delete=PROTECT` en lugar de `CASCADE`.

**Razón:** Si se usara `CASCADE`, borrar una Persona eliminaría automáticamente todos los registros asociados del Deportista o Socio: tiempos de nado, pagos, asistencias, participaciones en competencias, representantes, pertenencias a clubes, y vínculos socio-deportista. Esto constituiría una pérdida irreversible de historial deportivo y financiero.

Con `PROTECT`, Django lanza `ProtectedError` si se intenta borrar una Persona que tiene un Deportista o Socio vinculado. Esto obliga al usuario a desactivar primero el registro usando los campos `activo` / `estado` que ya existen en el modelo, preservando así el historial.

### 3.3 Detección de duplicados por cédula

**Decisión:** La clave de detección de "misma persona" es la cédula (`Persona.cedula`), no el nombre.

**Razón:** Dos personas pueden tener el mismo nombre y apellido (homónimos), pero la cédula es un identificador único por persona. Por esto `cedula` tiene `unique=True` en el modelo. El sistema verifica la cédula en el campo `numero_documento` del formulario de creación de Deportista: si la cédula ingresada ya existe en la base, se detecta automáticamente y se ofrece la opción de vincular la Persona existente.

### 3.4 Flujo de vinculación: Deportista que también es Socio (PROPIO)

**Escenario:** Una persona es Socio del club y también quiere registrarse como Deportista.

**Flujo implementado (dual):**

**Flujo A — Desde el formulario de creación de Deportista (autocompletado):**
1. El usuario escribe la cédula en el campo `numero_documento`.
2. El frontend llama a `GET /api/deportistas/verificar-cedula/?cedula=X`.
3. Si la Persona existe, es Socio, y es **mayor de 18 años**, se muestra un `ConfirmModal` con la info de la Persona: *"¿Desea vincular esta persona existente como deportista?"*.
4. Si el usuario confirma, se envía `persona_id_existente` al backend. El `DeportistaCreateSerializer` reutiliza la Persona existente en lugar de crear una nueva.
5. Si la Persona es **menor de 18 años**, se muestra un error sin ofrecer modal de vinculación.

**Flujo B — Desde la página de detalles del Socio (vincular-deportista):**
1. En `SocioDetailPage`, el usuario puede vincular un Deportista existente al Socio usando el endpoint `POST /api/socios/{id}/vincular-deportista/`.
2. El endpoint busca la primera `PertenenciaSocioClub` activa del Socio y crea un `SocioDeportista` con `tipo_responsabilidad` especificado.
3. Si el Deportista ya tiene un vínculo activo con otro Socio, se pide confirmación para reasignarlo.

**Flujo C — Creación directa (sin vinculación):**
Si la cédula no existe en el sistema, se crea una Persona nueva junto con el Deportista en el mismo `create()` del serializer.

### 3.5 Rechazo automático en flujo estándar de creación

**Decisión:** Cuando la cédula ingresada pertenece a una Persona que ya es Deportista, el sistema rechaza directamente con un mensaje de error, sin ofrecer vinculación automática.

**Razón:** Ya existe un Deportista con esa Persona. Crear un segundo Deportista vinculado a la misma Persona violaría la restricción `OneToOneField`. En este caso, el usuario debe buscar y editar el Deportista existente en lugar de crear uno nuevo.

Excepción: cuando la Persona es Socio (pero no Deportista) y es mayor de edad, SÍ se ofrece la vinculación, porque es un caso válido de doble rol.

### 3.6 Regla de pago novato/nadador y `es_novato` por defecto

**Decisión:** Todo Deportista nuevo se crea con `es_novato = True` (el modelo tiene `default=True`). Solo los novatos pagan una mensualidad; los nadadores no pagan.

**Reglas implementadas en el modelo** (`Deportista`):
- `pago_al_dia()`: un novato está al día si su último pago se registró dentro de los últimos 30 días; un nadador está **siempre** al día.
- `meses_pagados()`: devuelve el conjunto de meses (día 1) con pagos válidos (no anulados).
- `meses_adeudados()`: solo aplica a novatos. Calcula la serie de meses desde `fecha_entrada_novato` (o `fecha_inicio_entrenamiento`) hasta hoy, y devuelve los que no tienen pago válido. Los nadadores devuelven lista vacía.
- `meses_adeudados_count()`: longitud de la lista anterior.

**Razón:** La mensualidad se cobra a quien está en período de iniciación (novato). Al ser promovido a nadador, `es_novato` pasa a `False` y `fecha_entrada_novato` se limpia; el historial de pagos se conserva como registro, pero deja de exigirse el pago.

### 3.7 `mes_correspondiente` y anulación de pagos

**Decisión:** Cada `PagoHistorial` indica el **mes que cubre** (`mes_correspondiente`, día siempre 1) y puede marcarse a través de una reversa lógica (`anulado`) con `motivo_anulacion`.

**Razón de `mes_correspondiente`:** Un pago registrado hoy puede corresponder a un mes anterior (pago atrasado) o al mes en curso. Sin este campo, `meses_adeudados()` no podría saber qué meses están realmente cubiertos. En la BD el campo es **NOT NULL**: la migración 0024 hizo un `backfill` (derivó el mes de `fecha_pago`) y la 0025 lo dejó obligatorio. El serializer también lo exige.

**Razón de `anulado`:** En lugar de eliminar físicamente un pago (perdería el historial contable y permitiría re-registrar el mismo mes), se anula lógicamente. Anular el pago más reciente recalcula `estado_pago`, `ultimo_pago_fecha` y `ultimo_pago_monto` del Deportista con el pago válido anterior. Un mes anulado puede volver a pagarse.

### 3.8 Liga Cantonal como club especial

**Decisión:** `Club.es_liga_cantonal` (`BooleanField`, `default=False`) identifica al club que representa a la **Liga Cantonal** — una entidad distinta de los clubes privados.

**Razón:** Los Deportistas menores vinculados a la Liga Cantonal no requieren tener un Socio que responda por ellos (a diferencia de los clubes reales, donde un menor sin socio queda desactivado). El módulo de Liga Cantonal gestiona a los deportistas directamente bajo este club, y el flag permite distinguir ambos comportamientos. El comando `seed_clubes` crea "Liga Cantonal" con el flag en `True`.

---

## 4. Limitaciones de diseño conocidas

### 4.1 Una sola PertenenciaSocioClub activa por socio por club

`PertenenciaSocioClub` tiene `unique_together = ('socio', 'club')`. Esto significa que un Socio solo puede tener **una** pertenencia (historial) por club. Si un Socio se retira y vuelve al mismo club, se debe reactivar la pertenencia existente (dejar `fecha_fin` en `None` y `estado` en `ACTIVO`), en lugar de crear una nueva. No se pueden tener dos registros paralelos para el mismo par (socio, club).

**Impacto al vincular Deportistas:** El endpoint `vincular-deportista` busca la primera `PertenenciaSocioClub` con `estado='ACTIVO'` y la usa automáticamente. Si un Socio tiene pertenencias inactivas y una activa, se usa la activa sin importar cuál sea.

### 4.2 El campo `Deportista.club` es opcional

Un Deportista puede no estar vinculado a ningún Club. Esto es válido para Deportistas que aún no han sido asignados a un club, o que se registran de forma independiente.

### 4.3 La categoría se calcula por edad, no se almacena

`Deportista.get_categoria()` calcula la categoría en tiempo de ejecución basándose en la fecha de nacimiento de la Persona. No existe un campo `categoria` persistido. Esto significa que la categoría de un Deportista cambia automáticamente al cumplir años, sin intervención manual.

### 4.4 `SocioDeportista.socio` apunta a `PertenenciaSocioClub`, no a `Socio`

Aunque el nombre sugiere una relación directa con `Socio`, el FK de `SocioDeportista` apunta a `PertenenciaSocioClub`. Esto permite que un Deportista esté vinculado a un Socio **en el contexto de un Club específico**. Sin embargo, complica las consultas: para obtener el Socio dueño de un vínculo, se debe navegar `socio.socio` (PertenenciaSocioClub → Socio).

### 4.5 No hay validación de edad mínima para Deportistas

El modelo `Deportista` no valida la edad mínima del deportista. El campo `get_categoria()` retorna `'menor'` para edades < 6, pero no impide el registro. La validación de edad solo se aplica en el flujo de vinculación (no se puede vincular una Persona menor de 18 años como Deportista desde el formulario, pero sí se puede crear un Deportista menor directamente).

### 4.6 Los seed datos de prueba usan cédulas ficticias

El comando `seed_datos_prueba` genera Personas con el prefijo `[PRUEBA]` y cédulas en el rango 1000000001–1000000017. Estas colisionan con cédulas reales si el rango se solapa. El comando `--clean` elimina todos los registros con `[PRUEBA]` para mitigar esto.

### 4.7 Naming incoherente de los FKs heredados

En el código, los campos `Tiempo.Deportista` y `PagoHistorial.Deportista` están declarados con la inicial mayúscula (herencia histórica). A nivel de base de datos las columnas se llaman `Deportista_id`. El resto de los modelos usa convención minúscula (`persona_id`, `club_id`, `usuario_id`...). Es una inconsistencia de estilo, no funcional: las consultas ORM funcionan con el nombre del atributo y las columnas `Deportista_id` son las reales.

---

## 5. Endpoints principales relacionados con Socio-Deportista

| Endpoint | Método | Descripción |
|----------|--------|-------------|
| `GET /api/deportistas/verificar-cedula/?cedula=X` | GET | Verifica si una cédula existe en el sistema. Retorna `existe`, `persona_id`, `nombre`, `apellido`, `tiene_deportista`, `tiene_socio`, `es_mayor_de_edad`, `edad`. Usado por el frontend para decidir si ofrecer vinculación o autocompletado. |
| `POST /api/socios/{id}/vincular-deportista/` | POST | Vincula un Deportista existente a un Socio. Acepta `deportista_id`, `tipo_responsabilidad`, `confirmar_reasignacion`. Si el Deportista ya tiene vínculo activo con otro Socio, retorna 409 con `requiere_confirmacion=true` para que el frontend pida confirmación antes de reasignar. |
| `GET /api/socio-deportistas/por_deportista/?deportista_id=X` | GET | Retorna todos los vínculos activos Socio-Deportista para un Deportista dado. |
| `GET /api/socio-deportistas/por_socio/?socio_id=X` | GET | Retorna todos los vínculos activos Socio-Deportista para un Socio dado. |
| `GET /api/pertenencias-socio-club/?socio_id=X` | GET | Retorna las pertenencias de un Socio a clubs. Filtra por `socio_id` y `club_id`. |
