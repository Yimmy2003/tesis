# Resumen conversación (2026-12-17)

## Cambios realizados

### Usuarios
- `backend/api/models.py`: `Usuario.fecha_alta` con `default=timezone.now`.
- `backend/api/views.py`: acción `POST /api/usuarios/{id}/desactivar/` (setea `fecha_baja=hoy`).
- `frontend/src/pages/UsuariosPage.tsx`: se quitaron `fecha_alta/fecha_baja` del formulario; se agregó botón **Desactivar** (no se muestra si ya tiene baja o es el usuario actual).
- `frontend/src/services/api.ts`: `usuarioService.desactivar(id)`.
- `frontend/src/components/ui/Icon.tsx`: icono `user-x`.
- Migración: `api/migrations/0035_alter_usuario_fecha_alta.py` aplicada.

### Eventos / WhatsApp (wa.me, sesión abierta)
- Flujo elegido: usar enlace `wa.me` con mensaje prellenado (usa sesión WhatsApp Web/app abierta); no bot/API obligatoria.
- `frontend/src/pages/EventoFormPage.tsx`: al crear evento se pueden seleccionar deportistas y generar invitaciones al guardar; abre chats wa.me (máx. 10 por lote por límite de pop-ups) y redirige a Seguimiento.
- `backend/api/views.py` (`EventoViewSet.invitar`): devuelve `enlaces` y `sin_contacto`; pasa `request`; publica borrador al invitar.
- `frontend/src/pages/EventoDetailPage.tsx`: respeta `?tab=`, abre enlaces devueltos, botón **WhatsApp** por fila en Seguimiento, y botones manuales **Confirmar/Rechazar**.
- `frontend/src/services/api.ts`: `invitar` tipado con enlaces/sin_contacto; `participacionEventoService.whatsappLink/responderManual/getByToken`.

### Mensaje WhatsApp
- `backend/api/services/whatsapp.py`: mensaje mejorado (convocatoria AquaTrack, fecha/lugar/piscina/tipo, enlaces confirmar/rechazar). Se quitó firma `_Equipo AquaTrack_`.
- Regla de destino:
  - **Menor de edad (<18)**: envía a padre/tutor (Representante legal principal -> principal -> legal -> otro con teléfono; fallback Socio responsable activo).
  - **Mayor de edad**: envía al teléfono del deportista.
- `backend/api/views.py`: `whatsapp_link` y `invitar` usan contacto resuelto.
- `backend/api/models.py`: `ParticipacionEvento.get_url_respuesta` usa `SITE_URL` (o request/base fallback).
- `backend/core/settings.py`: `SITE_URL` configurable por env (default `http://localhost:5173`).

### Respuesta de invitación
- `backend/api/views.py`: `responder_por_token` soporta GET/POST (ya no auto-confirma); acción `responder_manual` (PATCH) para admin/profesor.
- `frontend/src/pages/ResponderEventoPage.tsx`: carga invitación por GET y solo responde al enviar formulario.

### Fixes
- `backend/api/models.py`: agregado `from django.conf import settings` (corrigía 500 en participaciones por `NameError`).
- Builds/checks: `npm run build` OK; `python3 manage.py check` OK.

## Pendientes / notas
- Reiniciar backend tras cambios Python.
- `wa.me` no envía automático: abre chat con mensaje listo; el usuario pulsa Enviar. Envío masivo automático requeriría Meta Cloud API o gateway local (QR).
- Producción: definir `SITE_URL=https://...` en `.env`.
- Validación cédula frontend (módulo 10) y otros pendientes menores señalados antes.
