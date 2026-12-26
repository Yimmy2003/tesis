import logging
import phonenumbers
from django.conf import settings

logger = logging.getLogger(__name__)


class WhatsAppService:
    """
    Servicio para envío de invitaciones por WhatsApp.
    Soporta Meta Cloud API (oficial) y fallback a enlaces wa.me.
    """

    def __init__(self):
        self.api_url = getattr(settings, 'WHATSAPP_API_URL', '')
        self.access_token = getattr(settings, 'WHATSAPP_ACCESS_TOKEN', '')
        self.phone_number_id = getattr(settings, 'WHATSAPP_PHONE_NUMBER_ID', '')
        self.use_api = bool(self.api_url and self.access_token and self.phone_number_id)

    def resolver_contacto(self, deportista):
        """Resuelve destinatario según edad: menor -> padre/tutor; adulto -> deportista."""
        nombre_deportista = f"{deportista.persona.nombre} {deportista.persona.apellido}".strip()
        es_menor = deportista.get_edad() < 18

        if not es_menor:
            telefono = (deportista.persona.telefono or '').strip()
            if telefono:
                return {
                    'telefono': telefono,
                    'nombre_destinatario': nombre_deportista,
                    'nombre_deportista': nombre_deportista,
                    'tipo': 'DEPORTISTA',
                    'es_menor': False,
                }
            return None

        # Menor de edad: buscar representante/tutor
        representantes = list(deportista.representantes.all()) if hasattr(deportista, '_prefetched_objects_cache') and 'representantes' in deportista._prefetched_objects_cache else list(deportista.representantes.all())
        # prioridad: legal principal -> cualquier principal -> legal -> cualquiera (con telefono)
        representantes_ordenados = sorted(
            [r for r in representantes if (r.telefono or '').strip()],
            key=lambda r: (
                0 if (r.tipo == 'legal' and r.es_principal) else
                1 if r.es_principal else
                2 if r.tipo == 'legal' else
                3
            )
        )
        if representantes_ordenados:
            r = representantes_ordenados[0]
            nombre_rep = f"{r.nombre} {r.apellido}".strip() or r.get_tipo_display()
            return {
                'telefono': r.telefono.strip(),
                'nombre_destinatario': nombre_rep,
                'nombre_deportista': nombre_deportista,
                'tipo': 'REPRESENTANTE',
                'relacion': r.relacion or r.get_tipo_display(),
                'es_menor': True,
            }

        # fallback: socio responsable
        vinculos = list(deportista.socios_responsables.select_related('socio__socio__persona').filter(activo=True))
        vinculos_ordenados = sorted(
            [v for v in vinculos if (getattr(v.socio.socio.persona, 'telefono', '') or '').strip()],
            key=lambda v: (0 if v.es_responsable_principal else 1)
        )
        if vinculos_ordenados:
            s = vinculos_ordenados[0].socio.socio
            nombre_rep = f"{s.persona.nombre} {s.persona.apellido}".strip()
            return {
                'telefono': s.persona.telefono.strip(),
                'nombre_destinatario': nombre_rep,
                'nombre_deportista': nombre_deportista,
                'tipo': 'SOCIO',
                'relacion': vinculos_ordenados[0].get_tipo_responsabilidad_display(),
                'es_menor': True,
            }

        return None
    
    def normalizar_telefono_ecuador(self, telefono: str) -> str:
        """Normaliza un teléfono ecuatoriano a formato internacional +593..."""
        telefono = ''.join(filter(str.isdigit, telefono))
        
        if telefono.startswith('593'):
            return '+' + telefono
        elif telefono.startswith('0'):
            return '+593' + telefono[1:]
        elif len(telefono) == 9:
            return '+593' + telefono
        elif len(telefono) == 10 and telefono.startswith('9'):
            return '+593' + telefono
        else:
            try:
                parsed = phonenumbers.parse(telefono, 'EC')
                if phonenumbers.is_valid_number(parsed):
                    return '+' + str(parsed.country_code) + str(parsed.national_number)
            except:
                pass
            return '+' + telefono
    
    def generar_enlace_wa_me(self, telefono: str, mensaje: str) -> str:
        """Genera enlace wa.me para apertura manual"""
        import urllib.parse
        telefono_limpio = ''.join(filter(str.isdigit, self.normalizar_telefono_ecuador(telefono)))
        mensaje_codificado = urllib.parse.quote(mensaje)
        return f"https://wa.me/{telefono_limpio}?text={mensaje_codificado}"
    
    def construir_mensaje_invitacion(self, deportista, evento, participacion, request=None, contacto=None) -> str:
        """Construye el mensaje de invitación personalizado"""
        contacto = contacto or self.resolver_contacto(deportista)
        nombre_deportista = f"{deportista.persona.nombre} {deportista.persona.apellido}".strip()
        nombre_destinatario = (contacto or {}).get('nombre_destinatario') or nombre_deportista
        es_menor = (contacto or {}).get('es_menor', deportista.get_edad() < 18)

        req = request or getattr(self, '_request', None)
        url_respuesta = participacion.get_url_respuesta(req)
        url_aceptar = f"{url_respuesta}?estado=CONFIRMADO"
        url_rechazar = f"{url_respuesta}?estado=RECHAZADO"

        lugar = evento.lugar or 'Por confirmar'
        piscina = (evento.piscina or '').strip() or 'Por confirmar'
        if piscina != 'Por confirmar':
            p = piscina.replace(' ', '')
            if p.isdigit():
                piscina = f"{p} metros"
            elif p.lower().endswith('m') and p[:-1].replace('.', '', 1).isdigit():
                piscina = f"{p[:-1]} metros"
        fecha_inicio = evento.fecha_inicio.strftime('%d/%m/%Y')
        fecha_fin = evento.fecha_fin.strftime('%d/%m/%Y')
        fecha_texto = fecha_inicio if fecha_inicio == fecha_fin else f"{fecha_inicio} al {fecha_fin}"

        if es_menor:
            saludo = f"Hola *{nombre_destinatario}*,\n\n"
            intro = f"Le informamos que *{nombre_deportista}* ha sido convocado/a al siguiente evento:\n\n"
            cierre = "Por favor confirme la asistencia del deportista:"
        else:
            saludo = f"Hola *{nombre_destinatario}*,\n\n"
            intro = "Te invitamos a participar en el siguiente evento:\n\n"
            cierre = "Por favor confirma tu asistencia:"

        mensaje = (
            f"🏊 *CONVOCATORIA*\n\n"
            f"{saludo}"
            f"{intro}"
            f"📌 *Evento:* {evento.nombre}\n"
            f"🏷️ *Tipo:* {evento.get_tipo_display()}\n"
            f"📅 *Fecha:* {fecha_texto}\n"
            f"📍 *Lugar:* {lugar}\n"
            f"🏟️ *Piscina:* {piscina}\n\n"
            f"{cierre}\n"
            f"✅ *Confirmar asistencia:* {url_aceptar}\n"
            f"❌ *No podrá asistir:* {url_rechazar}\n\n"
            f"Si el enlace no funciona, responda a este mensaje con *SÍ* para confirmar o con *NO* si no podrá asistir.\n\n"
            f"¡Contamos contigo!"
        )
        return mensaje

    def enviar_invitacion(self, deportista, evento, participacion, request=None):
        """
        Envía invitación por WhatsApp.
        Menor de edad: al padre/tutor. Mayor de edad: al deportista.
        """
        contacto = self.resolver_contacto(deportista)
        if not contacto or not contacto.get('telefono'):
            logger.warning(f"Sin teléfono de contacto para {deportista}")
            return {'success': False, 'error': 'Sin teléfono de contacto'}

        self._request = request or getattr(self, '_request', None)
        telefono = self.normalizar_telefono_ecuador(contacto['telefono'])
        mensaje = self.construir_mensaje_invitacion(deportista, evento, participacion, request=self._request, contacto=contacto)

        destino_log = f"Destino: {contacto['nombre_destinatario']} ({contacto['tipo']}) {telefono}"
        if self.use_api:
            resultado = self._enviar_via_api(telefono, mensaje)
        else:
            enlace = self.generar_enlace_wa_me(telefono, mensaje)
            resultado = {'success': True, 'enlace': enlace, 'metodo': 'wa.me'}
        resultado.update({
            'telefono': telefono,
            'destinatario': contacto['nombre_destinatario'],
            'destinatario_tipo': contacto['tipo'],
            'deportista': f"{deportista.persona.nombre} {deportista.persona.apellido}".strip(),
        })
        nota = destino_log
        if resultado.get('enlace'):
            nota += f"\nEnlace WhatsApp: {resultado['enlace']}"
        participacion.observaciones = f"{participacion.observaciones}\n{nota}".strip()
        participacion.save(update_fields=['observaciones'])
        logger.info(f"Invitación WhatsApp para {deportista}: {destino_log}")
        return resultado
    
    def _enviar_via_api(self, telefono: str, mensaje: str) -> dict:
        """Envía mensaje via Meta Cloud API"""
        import requests
        
        url = f"{self.api_url}/{self.phone_number_id}/messages"
        headers = {
            'Authorization': f'Bearer {self.access_token}',
            'Content-Type': 'application/json',
        }
        data = {
            'messaging_product': 'whatsapp',
            'to': telefono.replace('+', ''),
            'type': 'text',
            'text': {'body': mensaje},
        }
        
        try:
            response = requests.post(url, json=data, headers=headers, timeout=10)
            response.raise_for_status()
            logger.info(f"WhatsApp API: mensaje enviado a {telefono}")
            return {'success': True, 'response': response.json(), 'metodo': 'api'}
        except requests.RequestException as e:
            logger.error(f"Error enviando WhatsApp via API: {e}")
            # Fallback a wa.me
            enlace = self.generar_enlace_wa_me(telefono, mensaje)
            return {'success': False, 'error': str(e), 'enlace_fallback': enlace, 'metodo': 'wa.me_fallback'}
    
    def enviar_masivo(self, deportistas_eventos: list, request=None) -> dict:
        """
        Envía invitaciones masivas.
        deportistas_eventos: lista de tuplas (deportista, evento, participacion)
        """
        resultados = {'exitosos': 0, 'fallidos': 0, 'enlaces': []}
        
        for deportista, evento, participacion in deportistas_eventos:
            if request:
                self._request = request
            resultado = self.enviar_invitacion(deportista, evento, participacion, request)
            if resultado.get('success'):
                resultados['exitosos'] += 1
            else:
                resultados['fallidos'] += 1
            if 'enlace' in resultado:
                resultados['enlaces'].append({
                    'deportista': str(deportista),
                    'telefono': deportista.persona.telefono,
                    'enlace': resultado['enlace']
                })
        
        return resultados

    def construir_mensaje_cobranza(self, deportista, request=None) -> str:
        """
        Construye el mensaje de recordatorio de pago personalizado.
        Incluye: nombre, monto total, periodos/sesiones adeudadas, datos bancarios, día límite.
        """
        contacto = self.resolver_contacto(deportista)
        if not contacto or not contacto.get('telefono'):
            return None
        
        nombre_deportista = f"{deportista.persona.nombre} {deportista.persona.apellido}".strip()
        nombre_destinatario = contacto.get('nombre_destinatario') or nombre_deportista
        es_menor = contacto.get('es_menor', deportista.get_edad() < 18)

        from django.utils import timezone
        from api.models import Tarifa
        
        modalidad = getattr(deportista, 'modalidad_pago', None) or 'MENSUAL'
        config = Tarifa.get_instance()
        tarifa = deportista.get_tarifa_monto() if hasattr(deportista, 'get_tarifa_monto') else (config.monto_mensual if config else 0)
        dia_limite = config.dia_limite_pagos if config else 10
        
        hoy = timezone.localdate()
        hoy_str = hoy.strftime('%d/%m/%Y')
        
        # Calcular periodos adeudados
        periodos_texto = []
        monto_total = 0
        
        if modalidad == 'MENSUAL':
            meses_adeudados = deportista.meses_adeudados() if hasattr(deportista, 'meses_adeudados') else []
            if meses_adeudados:
                periodos_texto = [m.strftime('%m/%Y') for m in meses_adeudados]
                monto_total = tarifa * len(meses_adeudados)
            else:
                periodos_texto = ['Al día']
                monto_total = 0
        elif modalidad == 'SEMANAL':
            monto_total = tarifa
            periodos_texto = ['Semanal - consultar detalle']
        else:
            monto_total = tarifa
            periodos_texto = ['Por sesión - consultar detalle']
        
        periodos_str = ', '.join(periodos_texto[:3]) + ('...' if len(periodos_texto) > 3 else '')
        
        # Datos bancarios
        datos_bancarios = ''
        if config and config.institucion_bancaria:
            datos_bancarios = f"\n🏦 *Pago a:*\n"
            datos_bancarios += f"  Banco: {config.institucion_bancaria}\n"
            if config.tipo_cuenta:
                datos_bancarios += f"  Tipo: {config.get_tipo_cuenta_display()}\n"
            if config.datos_cuenta:
                dc = config.datos_cuenta
                if dc.get('titular'):
                    datos_bancarios += f"  Titular: {dc['titular']}\n"
                if dc.get('numero'):
                    datos_bancarios += f"  Cuenta: {dc['numero']}\n"
        
        if es_menor:
            saludo = f"Hola *{nombre_destinatario}*,\n\n"
            intro = f"Le recordamos el estado de pagos de *{nombre_deportista}*:"
        else:
            saludo = f"Hola *{nombre_destinatario}*,\n\n"
            intro = "Te recordamos tu estado de pagos:"
        
        mensaje = (
            f"💳 *RECORDATORIO DE PAGO - *\n\n"
            f"{saludo}"
            f"{intro}\n\n"
            f"👤 *Deportista:* {nombre_deportista}\n"
            f"📋 *Modalidad:* {deportista.get_modalidad_pago_display() if hasattr(deportista, 'get_modalidad_pago_display') else modalidad}\n"
            f"📅 *Periodos adeudados:* {periodos_str}\n"
            f"💰 *Monto total:* ${monto_total:,.2f}\n"
            f"📆 *Fecha:* {hoy_str}\n"
            f"⏰ *Día límite de pago:* {dia_limite} de cada mes\n"
            f"{datos_bancarios}"
            f"\nPor favor regulariza tu situación a la brevedad.\n"
            f"Gracias por tu confianza en ! 🏊‍♂️"
        )
        return mensaje

    def enviar_recordatorio_cobranza(self, deportista, request=None):
        """
        Envía recordatorio de pago por WhatsApp.
        Menor de edad: al padre/tutor. Mayor de edad: al deportista.
        """
        contacto = self.resolver_contacto(deportista)
        if not contacto or not contacto.get('telefono'):
            logger.warning(f"Sin teléfono de contacto para cobranza {deportista}")
            return {'success': False, 'error': 'Sin teléfono de contacto'}

        self._request = request or getattr(self, '_request', None)
        telefono = self.normalizar_telefono_ecuador(contacto['telefono'])
        mensaje = self.construir_mensaje_cobranza(deportista, request=self._request)
        
        if not mensaje:
            return {'success': False, 'error': 'No se pudo generar el mensaje'}

        destino_log = f"Destino cobranza: {contacto['nombre_destinatario']} ({contacto['tipo']}) {telefono}"
        if self.use_api:
            resultado = self._enviar_via_api(telefono, mensaje)
        else:
            enlace = self.generar_enlace_wa_me(telefono, mensaje)
            resultado = {'success': True, 'enlace': enlace, 'metodo': 'wa.me'}
        resultado.update({
            'telefono': telefono,
            'destinatario': contacto['nombre_destinatario'],
            'destinatario_tipo': contacto['tipo'],
            'deportista': f"{deportista.persona.nombre} {deportista.persona.apellido}".strip(),
        })
        logger.info(f"Recordatorio cobranza para {deportista}: {destino_log}")
        return resultado