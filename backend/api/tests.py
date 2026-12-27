import os
import tempfile
from io import StringIO
from pathlib import Path
from unittest.mock import patch

from django.core.files.base import ContentFile
from django.core.management import call_command
from django.core.management.base import CommandError
from django.test import TestCase, override_settings
from django.test.utils import CaptureQueriesContext
from django.db import connection
from django.utils import timezone
from rest_framework.test import APITestCase
from rest_framework import status
from datetime import date, datetime, time, timedelta, timezone as dt_timezone

from .models import Usuario, Persona, Deportista, Tiempo, Tarifa, Socio, Club, PertenenciaSocioClub, SocioDeportista, PagoHistorial, Horario, Asistencia


class DeportistaModelTest(TestCase):
    def setUp(self):
        self.persona = Persona.objects.create(
            nombre="Juan", apellido="Perez",
            fecha_nacimiento=date(2010, 5, 15)
        )
        self.deportista = Deportista.objects.create(persona=self.persona)

    def test_calcular_edad(self):
        self.assertEqual(self.deportista.get_edad(), 16)

    def test_calcular_categoria(self):
        self.assertEqual(self.deportista.get_categoria(), '15-17')

    def test_categoria_menor_6(self):
        self.persona.fecha_nacimiento = timezone.localdate() - timedelta(days=365 * 4)
        self.persona.save()
        self.assertEqual(self.deportista.get_categoria(), 'menor')


class UsuarioModelTest(TestCase):
    def setUp(self):
        self.admin = Usuario.objects.create_user(
            username='admin@test.com',
            email='admin@test.com',
            password='admin123',
            rol='admin',
            is_staff=True,
            first_name='Admin',
            last_name='Test'
        )

    def test_crear_usuario(self):
        self.assertEqual(self.admin.rol, 'admin')
        self.assertTrue(self.admin.is_staff)

    def test_verificar_password(self):
        self.assertTrue(self.admin.check_password('admin123'))


class SerializerValidationTest(TestCase):
    def test_deportista_fecha_futura(self):
        from .serializers import DeportistaCreateSerializer
        from rest_framework import serializers
        
        data = {
            'nombre': 'Test',
            'apellido': 'User',
            'fecha_nacimiento': timezone.localdate() + timedelta(days=30)
        }
        serializer = DeportistaCreateSerializer(data=data)
        self.assertFalse(serializer.is_valid())
        self.assertIn('fecha_nacimiento', serializer.errors)

    def test_tiempo_invalido(self):
        from .serializers import TiempoCreateSerializer
        
        data = {
            'Deportista': 1,
            'estilo': 'libre',
            'tiempo_segundos': -5
        }
        serializer = TiempoCreateSerializer(data=data)
        self.assertFalse(serializer.is_valid())
        self.assertIn('tiempo_segundos', serializer.errors)


class APIAuthTest(APITestCase):
    def setUp(self):
        self.admin = Usuario.objects.create_user(
            username='admin@test.com',
            email='admin@test.com',
            password='admin123',
            rol='admin'
        )

    def test_login_exito(self):
        response = self.client.post('/api/auth/login/', {
            'email': 'admin@test.com',
            'password': 'admin123'
        })
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('access', response.data)
        self.assertIn('refresh', response.data)

    def test_login_credenciales_invalidas(self):
        response = self.client.post('/api/auth/login/', {
            'email': 'admin@test.com',
            'password': 'wrongpassword'
        })
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_login_usuario_incorrecto(self):
        response = self.client.post('/api/auth/login/', {
            'email': 'noexiste@test.com',
            'password': 'admin123'
        })
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_login_email_case_insensitive(self):
        response = self.client.post('/api/auth/login/', {
            'email': 'ADMIN@TEST.COM',
            'password': 'admin123'
        })
        self.assertEqual(response.status_code, status.HTTP_200_OK)


class UsuarioEmailUnicoTest(APITestCase):
    def setUp(self):
        self.admin = Usuario.objects.create_user(
            username='admin@test.com',
            email='admin@test.com',
            password='admin123',
            rol='admin'
        )
        self.client.force_authenticate(user=self.admin)

    def payload(self, email):
        return {
            'email': email,
            'password': 'password123',
            'first_name': 'Nuevo',
            'last_name': 'Usuario',
            'rol': 'profesor',
        }

    def test_crear_usuario_email_duplicado(self):
        response = self.client.post('/api/usuarios/', self.payload('admin@test.com'))
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('email', response.data)

    def test_crear_usuario_email_duplicado_case_insensitive(self):
        response = self.client.post('/api/usuarios/', self.payload('ADMIN@TEST.COM'))
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('email', response.data)

    def test_login_email_inexistente(self):
        self.client.force_authenticate(user=None)
        response = self.client.post('/api/auth/login/', {
            'email': 'noexiste@test.com',
            'password': 'password123',
        })
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)


class DeportistaAPITest(APITestCase):
    def setUp(self):
        self.admin = Usuario.objects.create_user(
            username='admin@test.com',
            email='admin@test.com',
            password='admin123',
            rol='admin'
        )
        self.client.force_authenticate(user=self.admin)
        self.club = Club.objects.create(nombre='Club Test', direccion='Dir', activo=True)
        self.persona = Persona.objects.create(
            nombre="Juan", apellido="Perez",
            fecha_nacimiento=date(2010, 5, 15)
        )
        self.deportista = Deportista.objects.create(persona=self.persona)

    def test_listar_deportistas(self):
        response = self.client.get('/api/deportistas/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_crear_deportista(self):
        data = {
            'nombre': 'Maria',
            'apellido': 'Garcia',
            'fecha_nacimiento': '2015-03-20',
            'club': self.club.id,
        }
        response = self.client.post('/api/deportistas/', data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

    def test_crear_deportista_sin_club_rechaza(self):
        data = {
            'nombre': 'SinClub', 'apellido': 'Test',
            'fecha_nacimiento': '2015-03-20',
        }
        response = self.client.post('/api/deportistas/', data)
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('club', response.data)

    def test_filtrar_por_novato(self):
        response = self.client.get('/api/deportistas/?es_novato=true')
        self.assertEqual(response.status_code, status.HTTP_200_OK)


class TiempoAPITest(APITestCase):
    def setUp(self):
        self.admin = Usuario.objects.create_user(
            username='admin@test.com',
            email='admin@test.com',
            password='admin123',
            rol='admin'
        )
        self.client.force_authenticate(user=self.admin)
        self.persona = Persona.objects.create(
            nombre="Juan", apellido="Perez",
            fecha_nacimiento=date(2010, 5, 15)
        )
        self.deportista = Deportista.objects.create(persona=self.persona)

    def test_registrar_tiempo(self):
        data = {
            'Deportista': self.deportista.id,
            'estilo': 'libre',
            'tiempo_segundos': 45.5
        }
        response = self.client.post('/api/tiempos/', data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

    def test_tiempo_invalido(self):
        data = {
            'Deportista': self.deportista.id,
            'estilo': 'libre',
            'tiempo_segundos': -10
        }
        response = self.client.post('/api/tiempos/', data)
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)


class SocioDeportistaAsociacionTest(APITestCase):
    def setUp(self):
        self.admin = Usuario.objects.create_user(
            username='admin@test.com', email='admin@test.com',
            password='admin123', rol='admin'
        )
        self.client.force_authenticate(user=self.admin)
        self.club = Club.objects.create(nombre='Club Test', direccion='Dir', activo=True)
        self.persona_socio = Persona.objects.create(
            nombre='Roberto', apellido='Garcia',
            fecha_nacimiento=date(1985, 6, 15),
            cedula='DOC001'
        )
        self.socio = Socio.objects.create(persona=self.persona_socio, estado='ACTIVO')
        self.pertenencia = PertenenciaSocioClub.objects.create(
            socio=self.socio, club=self.club, estado='ACTIVO'
        )

    def test_crear_deportista_con_socio_id(self):
        data = {
            'nombre': 'Juan', 'apellido': 'Garcia',
            'fecha_nacimiento': '2015-03-20',
            'socio_id': self.socio.id,
            'club': self.club.id,
        }
        response = self.client.post('/api/deportistas/', data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        dep = Deportista.objects.get(id=response.data['id'])
        vinculo = SocioDeportista.objects.filter(deportista=dep, activo=True).first()
        self.assertIsNotNone(vinculo)
        self.assertEqual(vinculo.socio.socio.id, self.socio.id)
        self.assertEqual(vinculo.tipo_responsabilidad, 'PROPIO')
        self.assertTrue(vinculo.es_responsable_principal)

    def test_crear_deportista_sin_socio(self):
        data = {
            'nombre': 'Ana', 'apellido': 'Lopez',
            'fecha_nacimiento': '2012-08-20',
            'club': self.club.id,
        }
        response = self.client.post('/api/deportistas/', data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        dep = Deportista.objects.get(id=response.data['id'])
        self.assertFalse(SocioDeportista.objects.filter(deportista=dep, activo=True).exists())

    def test_socio_multiples_deportistas(self):
        deportistas_data = [
            {'nombre': 'Hijo1', 'apellido': 'Garcia', 'fecha_nacimiento': '2010-01-01', 'socio_id': self.socio.id, 'club': self.club.id},
            {'nombre': 'Hijo2', 'apellido': 'Garcia', 'fecha_nacimiento': '2012-05-15', 'socio_id': self.socio.id, 'club': self.club.id},
            {'nombre': 'Hijo3', 'apellido': 'Garcia', 'fecha_nacimiento': '2015-09-20', 'socio_id': self.socio.id, 'club': self.club.id},
        ]
        for data in deportistas_data:
            response = self.client.post('/api/deportistas/', data)
            self.assertEqual(response.status_code, status.HTTP_201_CREATED)


class MesCorrespondienteTest(APITestCase):
    """Tests for mes_correspondiente field and meses_adeudados logic."""

    def setUp(self):
        self.admin = Usuario.objects.create_user(
            username='admin@test.com', email='admin@test.com',
            password='admin123', rol='admin'
        )
        self.client.force_authenticate(user=self.admin)
        self.club = Club.objects.create(nombre='Club Test', direccion='Dir', activo=True)
        self.config = Tarifa.objects.create(monto_mensual=50.00)
        persona = Persona.objects.create(
            nombre='Carlos', apellido='Meses',
            fecha_nacimiento=date(2010, 3, 15)
        )
        self.novato = Deportista.objects.create(
            persona=persona, club=self.club,
            es_novato=True, fecha_entrada_novato=timezone.now() - timedelta(days=95)
        )

    def test_mes_correspondiente_guardado_en_historial(self):
        mes_pasado = str((timezone.localdate() - timedelta(days=35)).replace(day=1))
        self.client.post(
            f'/api/deportistas/{self.novato.id}/pagar/',
            {'monto': 50, 'mes_correspondiente': mes_pasado}, format='json'
        )
        pago = PagoHistorial.objects.first()
        self.assertEqual(str(pago.mes_correspondiente), mes_pasado)

    def test_rechaza_duplicado_mismo_mes(self):
        mes_pasado = str((timezone.localdate() - timedelta(days=35)).replace(day=1))
        self.client.post(
            f'/api/deportistas/{self.novato.id}/pagar/',
            {'monto': 50, 'mes_correspondiente': mes_pasado}, format='json'
        )
        resp = self.client.post(
            f'/api/deportistas/{self.novato.id}/pagar/',
            {'monto': 50, 'mes_correspondiente': mes_pasado}, format='json'
        )
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)

    def test_permite_reintento_mismo_mes_tras_anulacion(self):
        """El escenario clave: anular un pago de marzo y volver a pagar marzo."""
        mes_pasado = str((timezone.localdate() - timedelta(days=35)).replace(day=1))
        # 1. Registrar pago para el mes
        self.client.post(
            f'/api/deportistas/{self.novato.id}/pagar/',
            {'monto': 50, 'mes_correspondiente': mes_pasado}, format='json'
        )
        pago = PagoHistorial.objects.first()
        self.assertFalse(pago.anulado)
        # 2. Anular el pago
        self.client.patch(
            f'/api/pagos/{pago.id}/anular/',
            {'motivo_anulacion': 'Error de registro'}, format='json'
        )
        pago.refresh_from_db()
        self.assertTrue(pago.anulado)
        # 3. Volver a registrar pago para el mismo mes
        resp = self.client.post(
            f'/api/deportistas/{self.novato.id}/pagar/',
            {'monto': 50, 'mes_correspondiente': mes_pasado}, format='json'
        )
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertTrue(resp.data['success'])
        # 4. Verificar que ahora hay 2 pagos para ese mes, pero solo 1 no anulado
        pagos_mes = PagoHistorial.objects.filter(
            Deportista=self.novato, mes_correspondiente=mes_pasado
        )
        self.assertEqual(pagos_mes.count(), 2)
        self.assertEqual(pagos_mes.filter(anulado=False).count(), 1)

    def test_meses_adeudados_novato_sin_pagos(self):
        resp = self.client.get(f'/api/deportistas/{self.novato.id}/meses_adeudados/')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertGreater(resp.data['total'], 0)
        self.assertTrue(resp.data['es_novato'])

    def test_meses_adeudados_nadador_vacio(self):
        self.novato.es_novato = False
        self.novato.save()
        resp = self.client.get(f'/api/deportistas/{self.novato.id}/meses_adeudados/')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data['total'], 0)
        self.assertFalse(resp.data['es_novato'])

    def test_meses_adeudados_con_pago_parcial(self):
        mes_pasado = str((timezone.localdate() - timedelta(days=35)).replace(day=1))
        self.client.post(
            f'/api/deportistas/{self.novato.id}/pagar/',
            {'monto': 50, 'mes_correspondiente': mes_pasado}, format='json'
        )
        resp = self.client.get(f'/api/deportistas/{self.novato.id}/meses_adeudados/')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertNotIn(mes_pasado, resp.data['meses_adeudados'])

    def test_promocion_con_deuda_pendiente_fija_historico(self):
        mes_pasado = str((timezone.localdate() - timedelta(days=35)).replace(day=1))
        # Pago solo para un mes
        self.client.post(
            f'/api/deportistas/{self.novato.id}/pagar/',
            {'monto': 50, 'mes_correspondiente': mes_pasado}, format='json'
        )
        # Promover a nadador
        resp = self.client.patch(
            f'/api/deportistas/{self.novato.id}/novato/',
            {'action': 'promover'}, format='json'
        )
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.novato.refresh_from_db()
        self.assertFalse(self.novato.es_novato)
        # Nadador: meses_adeudados retorna vacío
        resp = self.client.get(f'/api/deportistas/{self.novato.id}/meses_adeudados/')
        self.assertEqual(resp.data['total'], 0)
        # Pago sigue en historial como registro
        pagos = PagoHistorial.objects.filter(Deportista=self.novato)
        self.assertEqual(pagos.count(), 1)

    def test_serializer_incluye_meses_adeudados(self):
        resp = self.client.get(f'/api/deportistas/{self.novato.id}/')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertIn('meses_adeudados', resp.data)
        self.assertIn('meses_adeudados_count', resp.data)
        self.assertIsInstance(resp.data['meses_adeudados'], list)

    def test_pago_a_nadador_rechaza(self):
        self.novato.es_novato = False
        self.novato.save()
        mes_pasado = str((timezone.localdate() - timedelta(days=35)).replace(day=1))
        resp = self.client.post(
            f'/api/deportistas/{self.novato.id}/pagar/',
            {'monto': 50, 'mes_correspondiente': mes_pasado}, format='json'
        )
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)


class TransicionNovatoNadadorTest(APITestCase):
    """Escenario completo: novato con pagos → promovido a nadador."""

    def setUp(self):
        self.admin = Usuario.objects.create_user(
            username='admin@test.com', email='admin@test.com',
            password='admin123', rol='admin'
        )
        self.client.force_authenticate(user=self.admin)
        self.club = Club.objects.create(nombre='Club Test', direccion='Dir', activo=True)
        self.config = Tarifa.objects.create(monto_mensual=50.00)
        persona = Persona.objects.create(
            nombre='Carlos', apellido='Transicion',
            fecha_nacimiento=date(2010, 3, 15)
        )
        self.deportista = Deportista.objects.create(
            persona=persona, club=self.club,
            es_novato=True, fecha_entrada_novato=timezone.now()
        )

    def test_escenario_completo_transicion(self):
        # Novato started 3 months ago so past months are valid
        entrada = timezone.localtime() - timedelta(days=90)
        self.deportista.fecha_entrada_novato = entrada
        self.deportista.save(update_fields=['fecha_entrada_novato'])
        base = entrada.date().replace(day=1)
        def mes_offset(m):
            total = base.month + m
            y = base.year + (total - 1) // 12
            m_adj = (total - 1) % 12 + 1
            return base.replace(year=y, month=m_adj)

        # FASE 1: Registrar los pagos del período de deuda (incluye mes actual)
        meses_a_pagar = [base, mes_offset(1), mes_offset(2)]
        mes_actual = timezone.localdate().replace(day=1)
        if mes_actual not in meses_a_pagar:
            meses_a_pagar.append(mes_actual)
        for mes in meses_a_pagar:
            self.client.post(
                f'/api/deportistas/{self.deportista.id}/pagar/',
                {'monto': 50, 'mes_correspondiente': str(mes)}, format='json'
            )
        self.assertEqual(
            PagoHistorial.objects.filter(Deportista=self.deportista).count(),
            len(meses_a_pagar)
        )

        # FASE 2: Novato al día = el mes actual está pagado (coherente con meses_adeudados)
        self.deportista.refresh_from_db()
        self.assertTrue(self.deportista.es_novato)
        self.assertTrue(self.deportista.pago_al_dia())
        self.assertEqual(self.deportista.meses_adeudados(), [])

        # FASE 3: Promover a nadador
        resp = self.client.patch(
            f'/api/deportistas/{self.deportista.id}/novato/',
            {'action': 'promover'}, format='json'
        )
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.deportista.refresh_from_db()
        self.assertFalse(self.deportista.es_novato)
        self.assertIsNone(self.deportista.fecha_entrada_novato)

        # FASE 4: pago_al_dia() siempre True para nadador
        self.assertTrue(self.deportista.pago_al_dia())
        # Verificar incluso con ultimo_pago_fecha viejo
        self.deportista.ultimo_pago_fecha = timezone.now() - timedelta(days=200)
        self.deportista.save(update_fields=['ultimo_pago_fecha'])
        self.assertTrue(self.deportista.pago_al_dia())

        # FASE 5: Historial sigue visible
        historial = PagoHistorial.objects.filter(Deportista=self.deportista)
        self.assertEqual(historial.count(), len(meses_a_pagar))
        for pago in historial:
            self.assertFalse(pago.anulado)

        # FASE 6: Serializer retorna estado_pago=True (nadador = al día)
        resp = self.client.get(f'/api/deportistas/{self.deportista.id}/')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertTrue(resp.data['estado_pago'])

        # FASE 7: Intentar pagar al nadador rechaza
        # Un mes sin pago válido (anterior al período) para llegar al chequeo de nadador
        mes_sin_pago = str(mes_offset(-1))
        resp = self.client.post(
            f'/api/deportistas/{self.deportista.id}/pagar/',
            {'monto': 50, 'mes_correspondiente': mes_sin_pago}, format='json'
        )
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('nadadores', str(resp.data))

        # FASE 8: No aparece en pagos_novatos
        resp = self.client.get('/api/deportistas/pagos_novatos/')
        nombres = [n['nombre'] for n in resp.data]
        self.assertNotIn('Carlos Transicion', nombres)


class PagoModuleTest(APITestCase):
    """Comprehensive tests for the payment module."""

    def setUp(self):
        self.admin = Usuario.objects.create_user(
            username='admin@test.com', email='admin@test.com',
            password='admin123', rol='admin'
        )
        self.profesor = Usuario.objects.create_user(
            username='profesor@test.com', email='profesor@test.com',
            password='profesor123', rol='profesor'
        )
        self.client.force_authenticate(user=self.admin)
        self.club = Club.objects.create(nombre='Club Test', direccion='Dir', activo=True)
        self.config = Tarifa.objects.create(monto_mensual=50.00)
        self.persona = Persona.objects.create(
            nombre='Juan', apellido='Novato',
            fecha_nacimiento=date(2010, 5, 15)
        )
        self.novato = Deportista.objects.create(
            persona=self.persona, club=self.club,
            es_novato=True, fecha_entrada_novato=timezone.now() - timedelta(days=95),
            estado_pago=False
        )

    # --- pagar() tests ---

    def test_pagar_novato_exitoso(self):
        response = self.client.post(
            f'/api/deportistas/{self.novato.id}/pagar/',
            {'monto': 50, 'metodo_pago': 'efectivo', 'mes_correspondiente': str((timezone.localdate() - timedelta(days=35)).replace(day=1))},
            format='json'
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(response.data['success'])
        self.novato.refresh_from_db()
        self.assertTrue(self.novato.estado_pago)
        self.assertEqual(float(self.novato.ultimo_pago_monto), 50.0)
        self.assertIsNotNone(self.novato.ultimo_pago_fecha)
        self.assertEqual(PagoHistorial.objects.count(), 1)

    def test_pagar_crea_historial(self):
        self.client.post(
            f'/api/deportistas/{self.novato.id}/pagar/',
            {'monto': 50, 'metodo_pago': 'transferencia', 'numero_comprobante': 'REF-001', 'mes_correspondiente': str((timezone.localdate() - timedelta(days=35)).replace(day=1))},
            format='json'
        )
        pago = PagoHistorial.objects.first()
        self.assertEqual(pago.Deportista_id, self.novato.id)
        self.assertEqual(float(pago.monto), 50.0)
        self.assertEqual(pago.metodo_pago, 'transferencia')
        self.assertEqual(pago.numero_comprobante, 'REF-001')
        self.assertEqual(pago.usuario, self.admin)

    def test_pagar_inactivo_rechaza(self):
        self.novato.activo = False
        self.novato.save()
        response = self.client.post(
            f'/api/deportistas/{self.novato.id}/pagar/',
            {'monto': 50, 'mes_correspondiente': str((timezone.localdate() - timedelta(days=35)).replace(day=1))}, format='json'
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_pagar_nadador_rechaza(self):
        self.novato.es_novato = False
        self.novato.save()
        response = self.client.post(
            f'/api/deportistas/{self.novato.id}/pagar/',
            {'monto': 50, 'mes_correspondiente': str((timezone.localdate() - timedelta(days=35)).replace(day=1))}, format='json'
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_pagar_monto_cero_rechaza(self):
        response = self.client.post(
            f'/api/deportistas/{self.novato.id}/pagar/',
            {'monto': 0, 'mes_correspondiente': str((timezone.localdate() - timedelta(days=35)).replace(day=1))}, format='json'
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_pagar_multiples_pagos(self):
        # Use past months so they don't get rejected as future
        mes1 = str(timezone.localdate().replace(day=1))
        mes2 = str((timezone.localdate() - timedelta(days=35)).replace(day=1))
        self.client.post(
            f'/api/deportistas/{self.novato.id}/pagar/',
            {'monto': 50, 'mes_correspondiente': mes1}, format='json'
        )
        self.client.post(
            f'/api/deportistas/{self.novato.id}/pagar/',
            {'monto': 50, 'mes_correspondiente': mes2}, format='json'
        )
        self.assertEqual(PagoHistorial.objects.count(), 2)
        self.novato.refresh_from_db()
        self.assertEqual(float(self.novato.ultimo_pago_monto), 50.0)

    # --- Vencimiento automático ---

    def test_novato_sin_pago_no_al_dia(self):
        self.assertFalse(self.novato.pago_al_dia())

    def test_novato_con_pago_mes_actual_al_dia(self):
        mes_actual = timezone.localdate().replace(day=1).isoformat()
        self.client.post(
            f'/api/deportistas/{self.novato.id}/pagar/',
            {'monto': 50, 'mes_correspondiente': mes_actual}, format='json'
        )
        self.novato.refresh_from_db()
        self.assertTrue(self.novato.pago_al_dia())

    def test_novato_con_solo_mes_viejo_pagado_no_al_dia(self):
        """Contradicción original 'Pagado pero Debe 1 mes': pagar solo un mes
        viejo debe mostrar el deportista NO al día (y coherente con la deuda)."""
        mes_viejo = (timezone.localdate() - timedelta(days=35)).replace(day=1).isoformat()
        self.client.post(
            f'/api/deportistas/{self.novato.id}/pagar/',
            {'monto': 50, 'mes_correspondiente': mes_viejo}, format='json'
        )
        self.novato.refresh_from_db()
        self.assertFalse(self.novato.pago_al_dia())
        detail = self.client.get(f'/api/deportistas/{self.novato.id}/')
        self.assertFalse(detail.data['estado_pago'])
        self.assertGreater(detail.data['meses_adeudados_count'], 0)

    def test_nadador_no_necesita_pago(self):
        self.novato.es_novato = False
        self.novato.save()
        self.assertTrue(self.novato.pago_al_dia())

    def test_serializer_estado_pago_dinamico(self):
        self.novato.ultimo_pago_fecha = timezone.now() - timedelta(days=60)
        self.novato.save()
        response = self.client.get(f'/api/deportistas/{self.novato.id}/')
        self.assertFalse(response.data['estado_pago'])

    # --- pagos_novatos endpoint ---

    def test_pagos_novatos_lista(self):
        response = self.client.get('/api/deportistas/pagos_novatos/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 1)

    def test_pagos_novatos_solo_admin(self):
        self.client.force_authenticate(user=self.profesor)
        response = self.client.get('/api/deportistas/pagos_novatos/')
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    # --- PagoHistorialViewSet ---

    def test_historial_list(self):
        PagoHistorial.objects.create(
            Deportista=self.novato, monto=50, usuario=self.admin,
            mes_correspondiente=timezone.localdate().replace(day=1)
        )
        response = self.client.get('/api/pagos/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 1)

    def test_historial_por_deportista(self):
        PagoHistorial.objects.create(
            Deportista=self.novato, monto=50, usuario=self.admin,
            mes_correspondiente=timezone.localdate().replace(day=1)
        )
        response = self.client.get(f'/api/pagos/por_deportista/?deportista_id={self.novato.id}')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 1)

    def test_historial_create_actualiza_deportista(self):
        response = self.client.post('/api/pagos/', {
            'Deportista': self.novato.id,
            'monto': 50,
            'mes_correspondiente': str(timezone.localdate().replace(day=1)),
            'metodo_pago': 'efectivo',
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.novato.refresh_from_db()
        self.assertTrue(self.novato.estado_pago)
        self.assertEqual(float(self.novato.ultimo_pago_monto), 50.0)

    def test_historial_create_nadador_rechaza(self):
        self.novato.es_novato = False
        self.novato.save()
        response = self.client.post('/api/pagos/', {
            'Deportista': self.novato.id,
            'monto': 50,
            'mes_correspondiente': str(timezone.localdate().replace(day=1)),
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_historial_delete_admin_only(self):
        pago = PagoHistorial.objects.create(
            Deportista=self.novato, monto=50, usuario=self.admin,
            mes_correspondiente=timezone.localdate().replace(day=1)
        )
        response = self.client.delete(f'/api/pagos/{pago.id}/')
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)

    # --- Tarifa ---

    def test_config_pago_get(self):
        response = self.client.get('/api/config-pago/config/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(float(response.data['monto_mensual']), 50.0)

    def test_config_pago_update(self):
        response = self.client.patch(
            '/api/config-pago/config/',
            {'monto_mensual': 75.00},
            format='json'
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.config.refresh_from_db()
        self.assertEqual(float(self.config.monto_mensual), 75.00)

    def test_config_pago_monto_negativo_rechaza(self):
        response = self.client.patch(
            '/api/config-pago/config/',
            {'monto_mensual': -10},
            format='json'
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_resumen_financiero_vacio(self):
        response = self.client.get('/api/pagos/resumen_financiero/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['total_general'], 0)
        self.assertEqual(response.data['por_mes'], [])

    def test_resumen_financiero_con_datos(self):
        mes_actual = timezone.localdate().replace(day=1)
        mes_anterior = (mes_actual - timedelta(days=1)).replace(day=1)
        PagoHistorial.objects.create(
            Deportista=self.novato, monto=50, metodo_pago='efectivo', usuario=self.admin,
            fecha_pago=timezone.now() - timedelta(days=10),
            mes_correspondiente=mes_anterior
        )
        PagoHistorial.objects.create(
            Deportista=self.novato, monto=75, metodo_pago='transferencia', usuario=self.admin,
            fecha_pago=timezone.now() - timedelta(days=5),
            mes_correspondiente=mes_actual
        )
        response = self.client.get('/api/pagos/resumen_financiero/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(float(response.data['total_general']), 125.0)
        self.assertEqual(len(response.data['por_metodo']), 2)

    def test_anular_pago(self):
        pago = PagoHistorial.objects.create(
            Deportista=self.novato, monto=50, usuario=self.admin,
            mes_correspondiente=timezone.localdate().replace(day=1)
        )
        response = self.client.patch(
            f'/api/pagos/{pago.id}/anular/',
            {'motivo_anulacion': 'Error en registro'},
            format='json'
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(response.data['anulado'])
        self.assertEqual(response.data['motivo_anulacion'], 'Error en registro')

    def test_anular_pago_recalcula_estado_unico_pago(self):
        mes_pasado = str((timezone.localdate() - timedelta(days=35)).replace(day=1))
        self.client.post(
            f'/api/deportistas/{self.novato.id}/pagar/',
            {'monto': 50, 'mes_correspondiente': mes_pasado}, format='json'
        )
        self.novato.refresh_from_db()
        self.assertTrue(self.novato.estado_pago)
        self.assertIsNotNone(self.novato.ultimo_pago_fecha)
        pago = PagoHistorial.objects.filter(Deportista=self.novato).first()
        self.client.patch(
            f'/api/pagos/{pago.id}/anular/',
            {'motivo_anulacion': 'Duplicado'},
            format='json'
        )
        self.novato.refresh_from_db()
        self.assertFalse(self.novato.estado_pago)
        self.assertIsNone(self.novato.ultimo_pago_fecha)
        self.assertIsNone(self.novato.ultimo_pago_monto)

    def test_anular_pago_recalcula_estado_con_pago_anterior(self):
        mes_pasado1 = str((timezone.localdate() - timedelta(days=65)).replace(day=1))
        mes_pasado2 = str((timezone.localdate() - timedelta(days=35)).replace(day=1))
        self.novato.ultimo_pago_fecha = timezone.now() - timedelta(days=40)
        self.novato.ultimo_pago_monto = 60
        self.novato.estado_pago = True
        self.novato.save()
        pago_nuevo = PagoHistorial.objects.create(
            Deportista=self.novato, monto=50, usuario=self.admin,
            fecha_pago=timezone.now() - timedelta(days=2),
            mes_correspondiente=mes_pasado1
        )
        self.client.post(
            f'/api/deportistas/{self.novato.id}/pagar/',
            {'monto': 50, 'mes_correspondiente': mes_pasado2}, format='json'
        )
        self.novato.refresh_from_db()
        self.assertEqual(float(self.novato.ultimo_pago_monto), 50.0)
        pagos = list(PagoHistorial.objects.filter(Deportista=self.novato).order_by('-fecha_pago'))
        pago_mas_reciente = pagos[0]
        self.client.patch(
            f'/api/pagos/{pago_mas_reciente.id}/anular/',
            {'motivo_anulacion': 'Error'},
            format='json'
        )
        self.novato.refresh_from_db()
        self.assertTrue(self.novato.estado_pago)
        self.assertEqual(float(self.novato.ultimo_pago_monto), 50.0)

    def test_historial_muestra_campos_anulado(self):
        pago = PagoHistorial.objects.create(
            Deportista=self.novato, monto=50, usuario=self.admin,
            anulado=True, motivo_anulacion='Duplicado',
            mes_correspondiente=timezone.localdate().replace(day=1)
        )
        response = self.client.get(f'/api/pagos/por_deportista/?deportista_id={self.novato.id}')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(response.data[0]['anulado'])
        self.assertEqual(response.data[0]['motivo_anulacion'], 'Duplicado')

    def test_resumen_financiero_excluye_anulados(self):
        PagoHistorial.objects.create(
            Deportista=self.novato, monto=100, usuario=self.admin,
            mes_correspondiente=timezone.localdate().replace(day=1)
        )
        PagoHistorial.objects.create(
            Deportista=self.novato, monto=50, usuario=self.admin, anulado=True,
            mes_correspondiente=(timezone.localdate().replace(day=1))
        )
        response = self.client.get('/api/pagos/resumen_financiero/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(float(response.data['total_general']), 100.0)

    def test_resumen_financiero_semana_y_mes(self):
        mes_actual = timezone.localdate().replace(day=1)
        mes_anterior = (mes_actual - timedelta(days=1)).replace(day=1)
        PagoHistorial.objects.create(
            Deportista=self.novato, monto=30, usuario=self.admin,
            fecha_pago=timezone.now() - timedelta(days=2),
            mes_correspondiente=mes_actual
        )
        PagoHistorial.objects.create(
            Deportista=self.novato, monto=80, usuario=self.admin,
            fecha_pago=timezone.now() - timedelta(days=40),
            mes_correspondiente=mes_anterior
        )
        response = self.client.get('/api/pagos/resumen_financiero/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertGreaterEqual(float(response.data['semana']['total']), 30)
        self.assertGreaterEqual(float(response.data['mes']['total']), 30)

    def test_anular_ambos_pagos_deja_estado_limpio(self):
        mes1 = str((timezone.localdate() - timedelta(days=65)).replace(day=1))
        mes2 = str((timezone.localdate() - timedelta(days=35)).replace(day=1))
        self.client.post(
            f'/api/deportistas/{self.novato.id}/pagar/',
            {'monto': 50, 'metodo_pago': 'efectivo', 'mes_correspondiente': mes1}, format='json'
        )
        self.client.post(
            f'/api/deportistas/{self.novato.id}/pagar/',
            {'monto': 50, 'metodo_pago': 'efectivo', 'mes_correspondiente': mes2}, format='json'
        )
        self.novato.refresh_from_db()
        self.assertTrue(self.novato.estado_pago)
        self.assertEqual(float(self.novato.ultimo_pago_monto), 50.0)
        pagos = list(PagoHistorial.objects.filter(Deportista=self.novato).order_by('fecha_pago'))
        self.assertEqual(len(pagos), 2)
        r1 = self.client.patch(
            f'/api/pagos/{pagos[0].id}/anular/',
            {'motivo_anulacion': 'Error'}, format='json'
        )
        self.assertEqual(r1.status_code, status.HTTP_200_OK)
        self.novato.refresh_from_db()
        self.assertTrue(self.novato.estado_pago)
        self.assertEqual(float(self.novato.ultimo_pago_monto), 50.0)
        r2 = self.client.patch(
            f'/api/pagos/{pagos[1].id}/anular/',
            {'motivo_anulacion': 'Duplicado'}, format='json'
        )
        self.assertEqual(r2.status_code, status.HTTP_200_OK)
        self.novato.refresh_from_db()
        self.assertFalse(self.novato.estado_pago)
        self.assertIsNone(self.novato.ultimo_pago_fecha)
        self.assertIsNone(self.novato.ultimo_pago_monto)
        r3 = self.client.post(
            f'/api/deportistas/{self.novato.id}/pagar/',
            {'monto': 50, 'metodo_pago': 'efectivo', 'mes_correspondiente': mes2}, format='json'
        )
        self.assertEqual(r3.status_code, status.HTTP_200_OK)
        self.novato.refresh_from_db()
        self.assertTrue(self.novato.estado_pago)
        self.assertEqual(float(self.novato.ultimo_pago_monto), 50.0)


class NovatoFlowTest(APITestCase):
    """Tests for the novato lifecycle: born-novato, review after 180 days, promote."""

    def setUp(self):
        self.admin = Usuario.objects.create_user(
            username='admin@test.com', email='admin@test.com',
            password='admin123', rol='admin'
        )
        self.client.force_authenticate(user=self.admin)
        self.club = Club.objects.create(nombre='Club Test', direccion='Dir', activo=True)

    def test_new_deportista_is_novato_by_default(self):
        data = {
            'nombre': 'Nuevo', 'apellido': 'Novato',
            'fecha_nacimiento': '2015-06-15',
            'club': self.club.id,
        }
        response = self.client.post('/api/deportistas/', data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        dep = Deportista.objects.get(id=response.data['id'])
        self.assertTrue(dep.es_novato)
        self.assertIsNotNone(dep.fecha_entrada_novato)

    def test_new_deportista_requiere_revision_false(self):
        data = {
            'nombre': 'Recien', 'apellido': 'Creado',
            'fecha_nacimiento': '2016-01-10',
            'club': self.club.id,
        }
        response = self.client.post('/api/deportistas/', data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        detail = self.client.get(f'/api/deportistas/{response.data["id"]}/')
        self.assertFalse(detail.data['requiere_revision_novato'])

    def test_old_novato_requiere_revision_true(self):
        persona = Persona.objects.create(
            nombre='Viejo', apellido='Novato',
            fecha_nacimiento=date(2010, 3, 10)
        )
        dep = Deportista.objects.create(
            persona=persona, club=self.club,
            es_novato=True,
            fecha_entrada_novato=timezone.now() - timedelta(days=200)
        )
        response = self.client.get(f'/api/deportistas/{dep.id}/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(response.data['requiere_revision_novato'])

    def test_promote_sets_novato_false(self):
        persona = Persona.objects.create(
            nombre='Para', apellido='Promover',
            fecha_nacimiento=date(2012, 7, 20)
        )
        dep = Deportista.objects.create(
            persona=persona, club=self.club,
            es_novato=True,
            fecha_entrada_novato=timezone.now() - timedelta(days=200)
        )
        response = self.client.patch(
            f'/api/deportistas/{dep.id}/novato/',
            {'action': 'promover'},
            format='json'
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        dep.refresh_from_db()
        self.assertFalse(dep.es_novato)
        self.assertIsNone(dep.fecha_entrada_novato)
        self.assertFalse(response.data['requiere_revision_novato'])

    def test_novato_filter_returns_only_novatos(self):
        persona = Persona.objects.create(
            nombre='Activo', apellido='Nadador',
            fecha_nacimiento=date(2011, 5, 5)
        )
        Deportista.objects.create(
            persona=persona, club=self.club,
            es_novato=False, fecha_entrada_novato=None
        )
        response = self.client.get('/api/deportistas/?es_novato=true')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        for dep in response.data['results']:
            self.assertTrue(dep['es_novato'])

    def test_socio_detail_muestra_todos_los_deportistas(self):
        persona_socio = Persona.objects.create(
            nombre='Socio', apellido='Test',
            fecha_nacimiento=date(1990, 1, 1), cedula='DOC_SD'
        )
        socio = Socio.objects.create(persona=persona_socio, estado='ACTIVO')
        pertenencia = PertenenciaSocioClub.objects.create(
            socio=socio, club=self.club, estado='ACTIVO'
        )
        for i in range(3):
            self.client.post('/api/deportistas/', {
                'nombre': f'Deportista{i}', 'apellido': 'Test',
                'fecha_nacimiento': f'201{i}-01-01', 'socio_id': socio.id,
                'club': self.club.id,
            })
        response = self.client.get(f'/api/socios/{socio.id}/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data['deportistas_asociados']), 3)

    def test_socio_inactivo_rechaza(self):
        persona_inactiva = Persona.objects.create(
            nombre='Inactivo', apellido='Test',
            fecha_nacimiento=date(1990, 1, 1),
            cedula='DOC999'
        )
        socio_inactivo = Socio.objects.create(persona=persona_inactiva, estado='INACTIVO')
        data = {
            'nombre': 'Test', 'apellido': 'Fail',
            'fecha_nacimiento': '2015-01-01',
            'socio_id': socio_inactivo.id,
        }
        response = self.client.post('/api/deportistas/', data)
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('socio_id', response.data)


class SocioVincularDeportistaTest(APITestCase):
    def setUp(self):
        self.admin = Usuario.objects.create_user(
            username='admin@test.com', email='admin@test.com',
            password='admin123', rol='admin'
        )
        self.client.force_authenticate(user=self.admin)
        self.club = Club.objects.create(nombre='Club Test', direccion='Dir', activo=True)
        self.persona_socio = Persona.objects.create(
            nombre='Roberto', apellido='Garcia',
            fecha_nacimiento=date(1985, 6, 15), cedula='DOC001'
        )
        self.socio = Socio.objects.create(persona=self.persona_socio, estado='ACTIVO')
        self.pertenencia = PertenenciaSocioClub.objects.create(
            socio=self.socio, club=self.club, estado='ACTIVO'
        )
        self.persona_dep = Persona.objects.create(
            nombre='Juan', apellido='Lopez',
            fecha_nacimiento=date(2010, 3, 15)
        )
        self.deportista = Deportista.objects.create(persona=self.persona_dep)

    def test_vincular_deportista_existente(self):
        response = self.client.post(
            f'/api/socios/{self.socio.id}/vincular-deportista/',
            {'deportista_id': self.deportista.id}
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 1)
        self.assertEqual(response.data[0]['nombre'], 'Juan')
        vinculo = SocioDeportista.objects.get(
            deportista=self.deportista, activo=True
        )
        self.assertEqual(vinculo.socio.socio.id, self.socio.id)

    def test_vincular_deportista_reemplaza_otro_socio_devuelve_conflicto(self):
        otro_socio_persona = Persona.objects.create(
            nombre='Otro', apellido='Socio',
            fecha_nacimiento=date(1990, 1, 1), cedula='DOC002'
        )
        otro_socio = Socio.objects.create(persona=otro_socio_persona, estado='ACTIVO')
        otra_pertenencia = PertenenciaSocioClub.objects.create(
            socio=otro_socio, club=self.club, estado='ACTIVO'
        )
        SocioDeportista.objects.create(
            socio=otra_pertenencia, deportista=self.deportista,
            tipo_responsabilidad='PADRE', activo=True
        )
        response = self.client.post(
            f'/api/socios/{self.socio.id}/vincular-deportista/',
            {'deportista_id': self.deportista.id}
        )
        self.assertEqual(response.status_code, status.HTTP_409_CONFLICT)
        self.assertTrue(response.data['requiere_confirmacion'])
        self.assertEqual(response.data['socio_actual']['nombre'], 'Otro')
        self.assertTrue(
            SocioDeportista.objects.filter(
                socio=otra_pertenencia, deportista=self.deportista, activo=True
            ).exists()
        )

    def test_vincular_deportista_reemplaza_con_confirmacion(self):
        otro_socio_persona = Persona.objects.create(
            nombre='Otro', apellido='Socio',
            fecha_nacimiento=date(1990, 1, 1), cedula='DOC002'
        )
        otro_socio = Socio.objects.create(persona=otro_socio_persona, estado='ACTIVO')
        otra_pertenencia = PertenenciaSocioClub.objects.create(
            socio=otro_socio, club=self.club, estado='ACTIVO'
        )
        SocioDeportista.objects.create(
            socio=otra_pertenencia, deportista=self.deportista,
            tipo_responsabilidad='PADRE', activo=True
        )
        response = self.client.post(
            f'/api/socios/{self.socio.id}/vincular-deportista/',
            {'deportista_id': self.deportista.id, 'confirmar_reasignacion': True}
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertFalse(
            SocioDeportista.objects.filter(
                socio=otra_pertenencia, deportista=self.deportista, activo=True
            ).exists()
        )
        self.assertTrue(
            SocioDeportista.objects.filter(
                socio=self.pertenencia, deportista=self.deportista, activo=True
            ).exists()
        )

    def test_vincular_deportista_sin_deportista_id(self):
        response = self.client.post(
            f'/api/socios/{self.socio.id}/vincular-deportista/',
            {}
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_vincular_deportista_inexistente(self):
        response = self.client.post(
            f'/api/socios/{self.socio.id}/vincular-deportista/',
            {'deportista_id': 99999}
        )
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)


class DeportistaCedulaTest(APITestCase):
    def setUp(self):
        self.admin = Usuario.objects.create_user(
            username='admin@test.com', email='admin@test.com',
            password='admin123', rol='admin'
        )
        self.client.force_authenticate(user=self.admin)
        self.club = Club.objects.create(nombre='Club Test', direccion='Dir', activo=True)

    def test_crear_deportista_con_cedula(self):
        data = {
            'nombre': 'Carlos', 'apellido': 'Mendoza',
            'fecha_nacimiento': '2010-05-15',
            'numero_documento': '1712345678',
            'club': self.club.id,
        }
        response = self.client.post('/api/deportistas/', data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        dep = Deportista.objects.get(id=response.data['id'])
        self.assertEqual(dep.persona.cedula, '1712345678')
        self.assertEqual(dep.get_edad(), 16)

    def test_crear_deportista_sin_cedula(self):
        data = {
            'nombre': 'Ana', 'apellido': 'Lopez',
            'fecha_nacimiento': '2012-08-20',
            'club': self.club.id,
        }
        response = self.client.post('/api/deportistas/', data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        dep = Deportista.objects.get(id=response.data['id'])
        self.assertIsNone(dep.persona.cedula)

    def test_cedula_duplicada_deportista_rechaza(self):
        persona1 = Persona.objects.create(
            nombre='Uno', apellido='Test',
            fecha_nacimiento=date(2010, 1, 1), cedula='1111111111'
        )
        Deportista.objects.create(persona=persona1)
        data = {
            'nombre': 'Dos', 'apellido': 'Test',
            'fecha_nacimiento': '2012-01-01',
            'numero_documento': '1111111111',
            'club': self.club.id,
        }
        response = self.client.post('/api/deportistas/', data)
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('numero_documento', response.data)

    def test_cedula_duplicada_socio_rechaza(self):
        persona_socio = Persona.objects.create(
            nombre='Roberto', apellido='Garcia',
            fecha_nacimiento=date(1985, 6, 15), cedula='2222222222'
        )
        Socio.objects.create(persona=persona_socio, estado='ACTIVO')
        data = {
            'nombre': 'Hijo', 'apellido': 'Garcia',
            'fecha_nacimiento': '2015-01-01',
            'numero_documento': '2222222222',
            'club': self.club.id,
        }
        response = self.client.post('/api/deportistas/', data)
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('numero_documento', response.data)

    def test_vincular_persona_mayor_edad(self):
        persona_socio = Persona.objects.create(
            nombre='Carlos', apellido='Zambrano',
            fecha_nacimiento=date(1990, 5, 15), cedula='3333333333'
        )
        Socio.objects.create(persona=persona_socio, estado='ACTIVO')
        data = {
            'nombre': 'Carlos', 'apellido': 'Zambrano',
            'fecha_nacimiento': '1990-05-15',
            'persona_id_existente': persona_socio.id,
            'numero_documento': '3333333333',
            'club': self.club.id,
        }
        response = self.client.post('/api/deportistas/', data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        dep = Deportista.objects.get(id=response.data['id'])
        self.assertEqual(dep.persona.id, persona_socio.id)
        self.assertEqual(dep.persona.cedula, '3333333333')

    def test_vincular_persona_menor_edad_rechaza(self):
        persona_menor = Persona.objects.create(
            nombre='Menor', apellido='Test',
            fecha_nacimiento=date(2015, 1, 1), cedula='4444444444'
        )
        Socio.objects.create(persona=persona_menor, estado='ACTIVO')
        data = {
            'nombre': 'Menor', 'apellido': 'Test',
            'fecha_nacimiento': '2015-01-01',
            'persona_id_existente': persona_menor.id,
            'numero_documento': '4444444444',
            'club': self.club.id,
        }
        response = self.client.post('/api/deportistas/', data)
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('persona_id_existente', response.data)

    def test_vincular_persona_existente_club_mismatch(self):
        club_a = Club.objects.create(nombre='Club A', direccion='Dir A', activo=True)
        club_b = Club.objects.create(nombre='Club B', direccion='Dir B', activo=True)
        persona_socio = Persona.objects.create(
            nombre='Socio', apellido='ClubA',
            fecha_nacimiento=date(1990, 1, 1), cedula='5555555555'
        )
        socio = Socio.objects.create(persona=persona_socio, estado='ACTIVO')
        PertenenciaSocioClub.objects.create(socio=socio, club=club_a, estado='ACTIVO')
        data = {
            'nombre': 'Deportista', 'apellido': 'Test',
            'fecha_nacimiento': '2010-05-15',
            'persona_id_existente': persona_socio.id,
            'club': club_b.id,
            'numero_documento': '5555555555',
        }
        response = self.client.post('/api/deportistas/', data)
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('club', response.data)

    def test_vincular_persona_existente_sin_socio_id(self):
        persona_socio = Persona.objects.create(
            nombre='Socio', apellido='Solo',
            fecha_nacimiento=date(1990, 1, 1), cedula='6666666666'
        )
        socio = Socio.objects.create(persona=persona_socio, estado='ACTIVO')
        PertenenciaSocioClub.objects.create(socio=socio, club=self.club, estado='ACTIVO')
        data = {
            'nombre': 'Socio', 'apellido': 'Solo',
            'fecha_nacimiento': '1990-01-01',
            'persona_id_existente': persona_socio.id,
            'numero_documento': '6666666666',
            'club': self.club.id,
        }
        response = self.client.post('/api/deportistas/', data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        dep = Deportista.objects.get(id=response.data['id'])
        self.assertEqual(dep.persona.id, persona_socio.id)

    def test_vincular_persona_existente_crea_sociodeportista_automatico(self):
        persona_socio = Persona.objects.create(
            nombre='Socio', apellido='Auto',
            fecha_nacimiento=date(1990, 1, 1), cedula='7777777777'
        )
        socio = Socio.objects.create(persona=persona_socio, estado='ACTIVO')
        pertenencia = PertenenciaSocioClub.objects.create(socio=socio, club=self.club, estado='ACTIVO')
        data = {
            'nombre': 'Socio', 'apellido': 'Auto',
            'fecha_nacimiento': '1990-01-01',
            'persona_id_existente': persona_socio.id,
            'numero_documento': '7777777777',
            'club': self.club.id,
        }
        response = self.client.post('/api/deportistas/', data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        dep = Deportista.objects.get(id=response.data['id'])
        vinculo = SocioDeportista.objects.filter(deportista=dep, socio=pertenencia, activo=True).first()
        self.assertIsNotNone(vinculo)
        self.assertEqual(vinculo.tipo_responsabilidad, 'PROPIO')
        self.assertTrue(vinculo.es_responsable_principal)


class LigaCantonalTest(APITestCase):
    """Tests for Liga Cantonal business rules."""

    def setUp(self):
        self.admin = Usuario.objects.create_user(
            username='admin@test.com', email='admin@test.com',
            password='admin123', rol='admin'
        )
        self.client.force_authenticate(user=self.admin)
        self.liga = Club.objects.create(
            nombre='Liga Cantonal', es_liga_cantonal=True, activo=True
        )
        self.club_real = Club.objects.create(
            nombre='Club Real Test', direccion='Dir', activo=True
        )

    def test_liga_cantonal_create_without_address(self):
        club = Club.objects.create(
            nombre='Liga Cantonal 2', es_liga_cantonal=True
        )
        self.assertTrue(club.es_liga_cantonal)
        self.assertEqual(club.direccion, '')
        self.assertEqual(club.telefono, '')
        self.assertEqual(club.email, '')

    def test_liga_cantonal_api_create(self):
        response = self.client.post('/api/clubes/', {
            'nombre': 'Liga API Test',
            'es_liga_cantonal': True,
        })
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        club = Club.objects.get(id=response.data['id'])
        self.assertTrue(club.es_liga_cantonal)

    def test_liga_cantonal_serializer_includes_field(self):
        response = self.client.get(f'/api/clubes/{self.liga.id}/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(response.data['es_liga_cantonal'])

    def test_minor_liga_cantonal_stays_active_without_socio(self):
        persona = Persona.objects.create(
            nombre='Menor', apellido='Liga',
            fecha_nacimiento=date(2015, 6, 15)
        )
        deportista = Deportista.objects.create(
            persona=persona, club=self.liga
        )
        self.assertTrue(deportista.activo)
        self.assertFalse(SocioDeportista.objects.filter(deportista=deportista).exists())

    def test_minor_liga_cantonal_not_deactivated_when_socio_removed(self):
        persona = Persona.objects.create(
            nombre='Menor', apellido='Test',
            fecha_nacimiento=date(2015, 6, 15)
        )
        deportista = Deportista.objects.create(
            persona=persona, club=self.liga
        )
        persona_socio = Persona.objects.create(
            nombre='Socio', apellido='Test',
            fecha_nacimiento=date(1990, 1, 1), cedula='DOC_LC_001'
        )
        socio = Socio.objects.create(persona=persona_socio, estado='ACTIVO')
        pertenencia = PertenenciaSocioClub.objects.create(
            socio=socio, club=self.liga, estado='ACTIVO'
        )
        vinculo = SocioDeportista.objects.create(
            socio=pertenencia, deportista=deportista,
            tipo_responsabilidad='PROPIO', es_responsable_principal=True,
            activo=True
        )
        deportista.refresh_from_db()
        self.assertTrue(deportista.activo)
        vinculo.delete()
        deportista.refresh_from_db()
        self.assertTrue(deportista.activo)

    def test_minor_real_club_deactivated_when_socio_removed(self):
        persona = Persona.objects.create(
            nombre='Menor', apellido='Real',
            fecha_nacimiento=date(2015, 6, 15)
        )
        deportista = Deportista.objects.create(
            persona=persona, club=self.club_real
        )
        persona_socio = Persona.objects.create(
            nombre='Socio', apellido='Real',
            fecha_nacimiento=date(1990, 1, 1), cedula='DOC_RC_001'
        )
        socio = Socio.objects.create(persona=persona_socio, estado='ACTIVO')
        pertenencia = PertenenciaSocioClub.objects.create(
            socio=socio, club=self.club_real, estado='ACTIVO'
        )
        vinculo = SocioDeportista.objects.create(
            socio=pertenencia, deportista=deportista,
            tipo_responsabilidad='PADRE', es_responsable_principal=True,
            activo=True
        )
        deportista.refresh_from_db()
        self.assertTrue(deportista.activo)
        vinculo.delete()
        deportista.refresh_from_db()
        self.assertFalse(deportista.activo)

    def test_liga_cantonal_club_info_includes_flag(self):
        persona = Persona.objects.create(
            nombre='Dep', apellido='Liga',
            fecha_nacimiento=date(2010, 1, 1)
        )
        deportista = Deportista.objects.create(persona=persona, club=self.liga)
        response = self.client.get(f'/api/deportistas/{deportista.id}/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(response.data['club_info']['es_liga_cantonal'])

    def test_liga_cantonal_in_clubes_list(self):
        response = self.client.get('/api/clubes/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        liga_data = next(c for c in response.data if c['nombre'] == 'Liga Cantonal')
        self.assertTrue(liga_data['es_liga_cantonal'])

    def test_liga_cantonal_seed_data(self):
        from django.core.management import call_command
        call_command('seed_clubes', verbosity=0)
        liga = Club.objects.get(nombre='Liga Cantonal')
        self.assertTrue(liga.es_liga_cantonal)
        self.assertEqual(Club.objects.filter(nombre='Liga Cantonal').count(), 1)

    def test_crear_deportista_liga_cantonal_sin_socio(self):
        data = {
            'nombre': 'Dep', 'apellido': 'Liga',
            'fecha_nacimiento': '2015-06-15',
            'club': self.liga.id,
        }
        response = self.client.post('/api/deportistas/', data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        dep = Deportista.objects.get(id=response.data['id'])
        self.assertEqual(dep.club, self.liga)
        self.assertFalse(SocioDeportista.objects.filter(deportista=dep).exists())

    def test_crear_deportista_liga_cantonal_socio_id_ignored(self):
        persona_socio = Persona.objects.create(
            nombre='Socio', apellido='Test',
            fecha_nacimiento=date(1990, 1, 1), cedula='DOC_LC_IGNORE'
        )
        socio = Socio.objects.create(persona=persona_socio, estado='ACTIVO')
        PertenenciaSocioClub.objects.create(socio=socio, club=self.liga, estado='ACTIVO')
        data = {
            'nombre': 'Dep', 'apellido': 'ConSocio',
            'fecha_nacimiento': '2015-06-15',
            'club': self.liga.id,
            'socio_id': socio.id,
        }
        response = self.client.post('/api/deportistas/', data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)


class IntegridadPagosP0Test(APITestCase):
    """Correcciones P0 del módulo de pagos: mes dentro de la deuda real,
    monto = tarifa vigente, historial protegido contra eliminación y
    revert de novato vía PATCH estándar."""

    def setUp(self):
        self.admin = Usuario.objects.create_user(
            username='admin@test.com', email='admin@test.com',
            password='admin123', rol='admin'
        )
        self.client.force_authenticate(user=self.admin)
        self.club = Club.objects.create(nombre='Club Test', direccion='Dir', activo=True)
        self.config = Tarifa.objects.create(monto_mensual=50.00)

    def _novato(self, entrada=None, **kwargs):
        persona = Persona.objects.create(
            nombre='Pago', apellido='Integridad',
            fecha_nacimiento=date(2009, 4, 10)
        )
        return Deportista.objects.create(
            persona=persona, club=self.club, es_novato=True,
            fecha_entrada_novato=entrada or (timezone.now() - timedelta(days=95)),
            **kwargs
        )

    def _nadador(self):
        persona = Persona.objects.create(
            nombre='Nad', apellido='Vuelve',
            fecha_nacimiento=date(2008, 2, 1)
        )
        return Deportista.objects.create(
            persona=persona, club=self.club, es_novato=False,
            fecha_entrada_novato=None
        )

    def test_pagar_legacy_mes_fuera_de_deuda_rechaza(self):
        """Un mes anterior a la entrada como novato NO pertenece a la deuda."""
        novato = self._novato(entrada=timezone.now())
        mes_previo = (timezone.localdate() - timedelta(days=35)).replace(day=1).isoformat()
        resp = self.client.post(
            f'/api/deportistas/{novato.id}/pagar/',
            {'monto': 50, 'mes_correspondiente': mes_previo}, format='json'
        )
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('mes_correspondiente', resp.data)

    def test_pagar_legacy_monto_no_tarifa_rechaza(self):
        novato = self._novato()
        mes = (timezone.localdate() - timedelta(days=35)).replace(day=1).isoformat()
        resp = self.client.post(
            f'/api/deportistas/{novato.id}/pagar/',
            {'monto': 75, 'mes_correspondiente': mes}, format='json'
        )
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('monto', resp.data)

    def test_pagar_legacy_monto_ok_vigente(self):
        novato = self._novato()
        mes = (timezone.localdate() - timedelta(days=35)).replace(day=1).isoformat()
        resp = self.client.post(
            f'/api/deportistas/{novato.id}/pagar/',
            {'monto': 50, 'mes_correspondiente': mes}, format='json'
        )
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertTrue(resp.data['success'])

    def test_pagos_unified_mes_futuro_rechaza(self):
        novato = self._novato()
        mes_futuro = (timezone.localdate().replace(day=1) + timedelta(days=32)).replace(day=1).isoformat()
        resp = self.client.post('/api/pagos/', {
            'Deportista': novato.id,
            'monto': 50,
            'mes_correspondiente': mes_futuro,
            'metodo_pago': 'efectivo',
        }, format='json')
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('mes_correspondiente', resp.data)

    def test_pagos_unified_monto_no_tarifa_rechaza(self):
        novato = self._novato()
        mes = (timezone.localdate() - timedelta(days=35)).replace(day=1).isoformat()
        resp = self.client.post('/api/pagos/', {
            'Deportista': novato.id,
            'monto': 80,
            'mes_correspondiente': mes,
            'metodo_pago': 'efectivo',
        }, format='json')
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('monto', resp.data)

    def test_pagos_unified_mes_fuera_de_deuda_rechaza(self):
        novato = self._novato(entrada=timezone.now())
        mes_previo = (timezone.localdate() - timedelta(days=35)).replace(day=1).isoformat()
        resp = self.client.post('/api/pagos/', {
            'Deportista': novato.id,
            'monto': 50,
            'mes_correspondiente': mes_previo,
            'metodo_pago': 'efectivo',
        }, format='json')
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('mes_correspondiente', resp.data)

    def test_pagos_unified_monto_ok(self):
        novato = self._novato()
        mes = (timezone.localdate() - timedelta(days=35)).replace(day=1).isoformat()
        resp = self.client.post('/api/pagos/', {
            'Deportista': novato.id,
            'monto': 50,
            'mes_correspondiente': mes,
            'metodo_pago': 'efectivo',
        }, format='json')
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)

    def test_eliminar_deportista_con_pagos_protegido(self):
        novato = self._novato()
        PagoHistorial.objects.create(
            Deportista=novato, monto=50, usuario=self.admin,
            mes_correspondiente=timezone.localdate().replace(day=1)
        )
        resp = self.client.delete(f'/api/deportistas/{novato.id}/')
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertTrue(Deportista.objects.filter(pk=novato.id).exists())
        self.assertEqual(PagoHistorial.objects.count(), 1)

    def test_eliminar_deportista_sin_pagos_ok(self):
        novato = self._novato()
        resp = self.client.delete(f'/api/deportistas/{novato.id}/')
        self.assertEqual(resp.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(Deportista.objects.filter(pk=novato.id).exists())

    def test_revert_nadador_a_novato_via_patch_reinicia_deuda(self):
        """Bug original: PATCH es_novato=True dejaba fecha_entrada_novato=None y
        calculaba una deuda retroactiva enorme desde fecha_inicio_entrenamiento."""
        nadador = self._nadador()
        resp = self.client.patch(
            f'/api/deportistas/{nadador.id}/',
            {'es_novato': True}, format='json'
        )
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        nadador.refresh_from_db()
        self.assertTrue(nadador.es_novato)
        self.assertIsNotNone(nadador.fecha_entrada_novato)
        self.assertEqual(
            timezone.localtime(nadador.fecha_entrada_novato).date(),
            timezone.localdate()
        )

        detail = self.client.get(f'/api/deportistas/{nadador.id}/')
        mes_actual = timezone.localdate().replace(day=1).isoformat()
        self.assertEqual(detail.data['meses_adeudados'], [mes_actual])

        resp = self.client.patch(
            f'/api/deportistas/{nadador.id}/',
            {'es_novato': False}, format='json'
        )
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        nadador.refresh_from_db()
        self.assertFalse(nadador.es_novato)
        self.assertIsNone(nadador.fecha_entrada_novato)



class AuditoriaAnulacionTest(APITestCase):
    """P1-1: anular un pago registra quién lo hizo y cuándo."""

    def setUp(self):
        self.admin = Usuario.objects.create_user(
            username='admin@test.com', email='admin@test.com',
            password='admin123', rol='admin',
            first_name='Admin', last_name='Anula'
        )
        self.client.force_authenticate(user=self.admin)
        self.club = Club.objects.create(nombre='Club Test', direccion='Dir', activo=True)
        self.config = Tarifa.objects.create(monto_mensual=50.00)
        persona = Persona.objects.create(
            nombre='Carlos', apellido='Auditoria',
            fecha_nacimiento=date(2009, 3, 15)
        )
        self.novato = Deportista.objects.create(
            persona=persona, club=self.club,
            es_novato=True, fecha_entrada_novato=timezone.now() - timedelta(days=95)
        )

    def test_anular_registra_quien_y_cuando(self):
        mes = (timezone.localdate() - timedelta(days=35)).replace(day=1).isoformat()
        self.client.post(
            f'/api/deportistas/{self.novato.id}/pagar/',
            {'monto': 50, 'mes_correspondiente': mes}, format='json'
        )
        pago = PagoHistorial.objects.first()
        resp = self.client.patch(
            f'/api/pagos/{pago.id}/anular/',
            {'motivo_anulacion': 'Error de registro'}, format='json'
        )
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        pago.refresh_from_db()
        self.assertTrue(pago.anulado)
        self.assertEqual(pago.anulado_por, self.admin)
        self.assertIsNotNone(pago.fecha_anulacion)

    def test_historial_muestra_anulado_por_y_fecha(self):
        mes = (timezone.localdate() - timedelta(days=35)).replace(day=1).isoformat()
        self.client.post(
            f'/api/deportistas/{self.novato.id}/pagar/',
            {'monto': 50, 'mes_correspondiente': mes}, format='json'
        )
        pago = PagoHistorial.objects.first()
        self.client.patch(
            f'/api/pagos/{pago.id}/anular/',
            {'motivo_anulacion': 'Duplicado'}, format='json'
        )
        resp = self.client.get(
            f'/api/pagos/por_deportista/?deportista_id={self.novato.id}'
        )
        item = resp.data[0]
        self.assertTrue(item['anulado'])
        self.assertEqual(item['anulado_por'], self.admin.id)
        self.assertEqual(item['anulado_por_nombre'], 'Admin Anula')
        self.assertIsNotNone(item['fecha_anulacion'])
        self.assertEqual(item['motivo_anulacion'], 'Duplicado')

    def test_sin_anular_los_campos_estan_vacios(self):
        mes = (timezone.localdate() - timedelta(days=35)).replace(day=1).isoformat()
        self.client.post(
            f'/api/deportistas/{self.novato.id}/pagar/',
            {'monto': 50, 'mes_correspondiente': mes}, format='json'
        )
        resp = self.client.get(
            f'/api/pagos/por_deportista/?deportista_id={self.novato.id}'
        )
        item = resp.data[0]
        self.assertFalse(item['anulado'])
        self.assertIsNone(item['anulado_por'])
        self.assertIsNone(item['anulado_por_nombre'])
        self.assertIsNone(item['fecha_anulacion'])



class CobranzaEndpointTest(APITestCase):
    """P1-2: endpoint de cobranza con deuda real, cartera total y paginación."""

    def setUp(self):
        self.admin = Usuario.objects.create_user(
            username='admin@test.com', email='admin@test.com',
            password='admin123', rol='admin'
        )
        self.profesor = Usuario.objects.create_user(
            username='prof@test.com', email='prof@test.com',
            password='prof123', rol='profesor'
        )
        self.client.force_authenticate(user=self.admin)
        self.club = Club.objects.create(nombre='Club Test', direccion='Dir', activo=True)
        self.config = Tarifa.objects.create(monto_mensual=50.00)

    def _mes_actual(self):
        """Primer día del mes en curso (lo que usa /api/pagos/cobranza/)."""
        return timezone.localdate().replace(day=1)

    def _mes(self, meses_atras):
        """Primer día del mes que está `meses_atras` meses antes del mes actual.

        Todo se ancla a meses, no a días: los fixtures dan el mismo resultado
        sin importar el día del mes en que se corran los tests.
        """
        actual = self._mes_actual()
        total = actual.year * 12 + (actual.month - 1) - meses_atras
        return date(total // 12, total % 12 + 1, 1)

    def _novato(self, meses_entrada=3):
        """Novato que entró el día 15 del mes de hace `meses_entrada` meses."""
        persona = Persona.objects.create(
            nombre='Cobra', apellido='Test',
            fecha_nacimiento=date(2009, 4, 10)
        )
        entrada = timezone.make_aware(datetime.combine(self._mes(meses_entrada), time(12, 0)))
        return Deportista.objects.create(
            persona=persona, club=self.club, es_novato=True,
            fecha_entrada_novato=entrada
        )

    def _nadador(self):
        persona = Persona.objects.create(
            nombre='Nad', apellido='Cobranza',
            fecha_nacimiento=date(2008, 2, 1)
        )
        return Deportista.objects.create(
            persona=persona, club=self.club, es_novato=False,
            fecha_entrada_novato=None
        )

    def _pagar(self, deportista, meses_atras):
        """Registra el pago del mes que está `meses_atras` meses antes del actual."""
        PagoHistorial.objects.create(
            Deportista=deportista, monto=50, usuario=self.admin,
            mes_correspondiente=self._mes(meses_atras)
        )

    def _pagar_todo(self, deportista, meses_entrada=3):
        """Paga todos los meses adeudados de un novato entrado hace
        `meses_entrada` meses (mes de entrada + intermedios + mes actual)."""
        for atras in range(meses_entrada, -1, -1):
            self._pagar(deportista, atras)

    def test_cobranza_solo_incluye_morosos_con_deuda_real(self):
        """Un novato al día y un nadador NO aparecen; solo quien debe."""
        moroso = self._novato()               # 3 meses de entrada → debe 4 meses
        al_dia = self._novato()
        self._pagar_todo(al_dia)             # pagan los 4 → queda al día
        self._nadador()

        resp = self.client.get('/api/pagos/cobranza/')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data['count'], 1)
        item = resp.data['results'][0]
        self.assertEqual(item['id'], moroso.id)
        self.assertEqual(item['meses_adeudados_count'], 4)
        self.assertTrue(item['debe_mes_actual'])
        self.assertEqual(item['monto_total'], '200.00')
        self.assertEqual(
            item['meses_adeudados'],
            [str(self._mes(a)) for a in (3, 2, 1, 0)],
        )

    def test_deuda_congelada_de_promovido_nunca_aparece_en_cobranza(self):
        """Caso crítico pedido: un deportista fue novato, acumuló varios meses
        de deuda SIN PAGAR y luego fue promovido a nadador (su deuda queda
        'congelada' en el historial). NO debe aparecer en /api/pagos/cobranza/
        ni en el top-5 del Dashboard, sin importar cuántos meses congele."""
        # 1) Deuda congelada total: fue novato desde hace 13 meses y nunca
        #    pagó nada.
        congelada_total = self._novato(meses_entrada=13)
        # 2) Deuda congelada parcial: pagó solo un par de meses viejos y luego
        #    dejó de pagar.
        congelada_parcial = self._novato(meses_entrada=13)
        self._pagar(congelada_parcial, 13)
        self._pagar(congelada_parcial, 12)
        # 3) Un moroso real que SÍ sigue siendo novato (debe 4 meses).
        moroso = self._novato()

        # Mientras eran novatos acumularon deuda real (meses impagos > 0).
        for d in (congelada_total, congelada_parcial):
            antes = self.client.get(f'/api/deportistas/{d.id}/meses_adeudados/')
            self.assertGreater(antes.data['total'], 0)

        # Promover a nadador por el endpoint real (solo admin).
        for d in (congelada_total, congelada_parcial):
            resp = self.client.patch(
                f'/api/deportistas/{d.id}/novato/',
                {'action': 'promover'}, format='json'
            )
            self.assertEqual(resp.status_code, status.HTTP_200_OK)
            d.refresh_from_db()
            self.assertFalse(d.es_novato)
            self.assertIsNone(d.fecha_entrada_novato)

        # La deuda quedó congelada: ya no cuenta meses adeudados, pero los
        # pagos que SÍ registró mientras era novato siguen en su historial.
        self.assertTrue(
            PagoHistorial.objects.filter(Deportista=congelada_parcial).exists()
        )
        for d in (congelada_total, congelada_parcial):
            r = self.client.get(f'/api/deportistas/{d.id}/meses_adeudados/')
            self.assertEqual(r.data['total'], 0)

        # La cobranza SOLO ve al moroso real: los promovidos no aparecen
        # ni inflan cartera/morosos_actual, pese a tener meses congelados.
        resp = self.client.get('/api/pagos/cobranza/')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data['count'], 1)
        ids = {i['id'] for i in resp.data['results']}
        self.assertNotIn(congelada_total.id, ids)
        self.assertNotIn(congelada_parcial.id, ids)
        self.assertIn(moroso.id, ids)
        self.assertEqual(resp.data['morosos_actual'], 1)
        # Único moroso: 4 meses impagos × 50.00
        self.assertEqual(resp.data['results'][0]['meses_adeudados_count'], 4)
        self.assertEqual(resp.data['cartera_total'], '200.00')

        # El top-5 del Dashboard se pinta desde cobranza.results (página 1),
        # así que lo mismo garantiza que los promovidos nunca llegan a la
        # tarjeta, incluso con la deuda congelada más grande.
        self.assertEqual(len(resp.data['results']), 1)
        self.assertEqual(resp.data['results'][0]['id'], moroso.id)

    def test_cobranza_requiere_admin(self):
        self.client.force_authenticate(user=self.profesor)
        resp = self.client.get('/api/pagos/cobranza/')
        self.assertEqual(resp.status_code, status.HTTP_403_FORBIDDEN)

    def test_cobranza_con_mas_de_20_deportistas_contabiliza_todos(self):
        """El bug de la cartera invisible: con >20 morosos, los que están fuera
        de la página 1 deben seguir contando en count/cartera/morosos_actual."""
        total = 25
        ids = [self._novato().id for _ in range(total)]

        resp = self.client.get('/api/pagos/cobranza/')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data['count'], total)
        self.assertEqual(len(resp.data['results']), 20)
        self.assertEqual(resp.data['cartera_total'], '5000.00')
        self.assertEqual(resp.data['morosos_actual'], total)

        resp_p2 = self.client.get('/api/pagos/cobranza/?page=2')
        self.assertEqual(resp_p2.status_code, status.HTTP_200_OK)
        self.assertEqual(len(resp_p2.data['results']), 5)

        paginas = set()
        for item in resp.data['results']:
            paginas.add(item['id'])
        for item in resp_p2.data['results']:
            paginas.add(item['id'])
        self.assertEqual(len(paginas), total)
        self.assertTrue(set(ids).issubset(paginas))

    def test_cobranza_sin_n_plus_1_con_mas_de_20_morosos(self):
        """El endpoint no dispara una query por deportista: con 25 morosos
        el número total de queries es constante (config + deportistas +
        pagos con un solo Prefetch + paginación sin DB)."""
        for _ in range(25):
            self._novato()
        with CaptureQueriesContext(connection) as ctx:
            resp = self.client.get('/api/pagos/cobranza/')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data['count'], 25)
        self.assertLessEqual(len(ctx.captured_queries), 3)

    def test_cobranza_expone_dia_limite_pagos(self):
        self.config.dia_limite_pagos = 15
        self.config.save()
        self._novato()
        resp = self.client.get('/api/pagos/cobranza/')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data['dia_limite_pagos'], 15)
        self.assertEqual(resp.data['mes_actual'], timezone.localdate().replace(day=1).isoformat())

    def test_cobranza_cartera_refleja_deuda_real(self):
        """Un moroso con 2 meses adeudados aporta 2×tarifa a la cartera."""
        self._novato(meses_entrada=2)         # sin pagos → debe 3 meses
        moroso_2m = self._novato(meses_entrada=2)
        self._pagar(moroso_2m, 2)              # paga el mes más viejo → 2 meses

        resp = self.client.get('/api/pagos/cobranza/')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data['count'], 2)
        items = {i['id']: i for i in resp.data['results']}
        self.assertEqual(items[moroso_2m.id]['meses_adeudados_count'], 2)
        self.assertEqual(items[moroso_2m.id]['monto_total'], '100.00')
        self.assertEqual(resp.data['cartera_total'], '250.00')

    def test_cobranza_mes_viejo_pagado_no_aporta(self):
        """Pagar solo un mes viejo no quita la deuda actual, pero SÍ reduce
        la cartera frente a quien no ha pagado nada."""
        sin_pagos = self._novato()               # entrada hace 3 meses → debe 4
        pago_viejo = self._novato()
        self._pagar(pago_viejo, 3)              # paga el mes de entrada → 3

        resp = self.client.get('/api/pagos/cobranza/')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        items = {i['id']: i for i in resp.data['results']}
        self.assertEqual(items[sin_pagos.id]['meses_adeudados_count'], 4)
        self.assertEqual(items[sin_pagos.id]['monto_total'], '200.00')
        self.assertEqual(items[pago_viejo.id]['meses_adeudados_count'], 3)
        self.assertEqual(items[pago_viejo.id]['monto_total'], '150.00')



class TarifaDiaLimiteTest(APITestCase):
    """P1-3: dia_limite_pagos configurable entre 1 y 28."""

    def setUp(self):
        self.admin = Usuario.objects.create_user(
            username='admin@test.com', email='admin@test.com',
            password='admin123', rol='admin', is_staff=True
        )
        self.client.force_authenticate(user=self.admin)
        self.config = Tarifa.objects.create(monto_mensual=50.00)

    def test_admin_puede_configurar_dia_limite(self):
        resp = self.client.patch('/api/config-pago/config/', {'dia_limite_pagos': 15}, format='json')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.config.refresh_from_db()
        self.assertEqual(self.config.dia_limite_pagos, 15)

    def test_dia_limite_default_10(self):
        self.config.refresh_from_db()
        self.assertEqual(self.config.dia_limite_pagos, 10)

    def test_dia_limite_fuera_de_rango_rechazado(self):
        for valor in [0, 29, 100]:
            resp = self.client.patch('/api/config-pago/config/', {'dia_limite_pagos': valor}, format='json')
            self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST, f'día {valor} debió rechazarse')
        self.config.refresh_from_db()
        self.assertEqual(self.config.dia_limite_pagos, 10)

    def test_cobranza_usa_dia_limite_configurado(self):
        self.config.dia_limite_pagos = 20
        self.config.save()
        persona = Persona.objects.create(nombre='Cobra', apellido='Limite', fecha_nacimiento=date(2009, 1, 1))
        Deportista.objects.create(
            persona=persona, es_novato=True,
            fecha_entrada_novato=timezone.now() - timedelta(days=95)
        )
        resp = self.client.get('/api/pagos/cobranza/')
        self.assertEqual(resp.data['dia_limite_pagos'], 20)



class HorarioModuleTest(APITestCase):
    """Tests del módulo de Horarios y su integración con Asistencia."""

    def setUp(self):
        self.admin = Usuario.objects.create_user(
            username='admin@test.com', email='admin@test.com',
            password='admin123', rol='admin'
        )
        self.profesor = Usuario.objects.create_user(
            username='profesor@test.com', email='profesor@test.com',
            password='profesor123', rol='profesor'
        )
        self.client.force_authenticate(user=self.admin)
        self.club_a = Club.objects.create(nombre='Club A', direccion='Dir A', activo=True)
        self.club_b = Club.objects.create(nombre='Club B', direccion='Dir B', activo=True)
        self.manana = Horario.objects.create(
            hora=__import__('datetime').time(5, 30), etiqueta='Turno mañana',
            lunes=True, martes=True, miercoles=True, jueves=True, viernes=True,
            sabado=False, domingo=False,
        )
        self.sabado = Horario.objects.create(
            hora=__import__('datetime').time(7, 0), etiqueta='Sábado',
            lunes=False, martes=False, miercoles=False, jueves=False, viernes=False,
            sabado=True, domingo=False,
        )

    def _crear_deportista(self, nombre='Ana', club=None):
        persona = Persona.objects.create(
            nombre=nombre, apellido='Paredes',
            fecha_nacimiento=date(2010, 5, 15)
        )
        return Deportista.objects.create(persona=persona, club=club or self.club_a)

    # ── Modelo ──

    def test_aplica_el_dia(self):
        from datetime import date
        lunes = date(2026, 9, 28)
        sabado = date(2026, 10, 3)
        self.assertTrue(self.manana.aplica_el_dia(lunes))
        self.assertFalse(self.manana.aplica_el_dia(sabado))
        self.assertFalse(self.sabado.aplica_el_dia(lunes))
        self.assertTrue(self.sabado.aplica_el_dia(sabado))

    def test_horario_requiere_al_menos_un_dia(self):
        response = self.client.post('/api/horarios/', {
            'hora': '06:00', 'etiqueta': '',
            'lunes': False, 'martes': False, 'miercoles': False,
            'jueves': False, 'viernes': False, 'sabado': False, 'domingo': False,
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    # ── CRUD Horarios (solo admin en mutaciones) ──

    def test_admin_crea_actualiza_elimina_horario(self):
        response = self.client.post('/api/horarios/', {
            'hora': '06:00', 'etiqueta': 'Extra',
            'lunes': True, 'martes': True, 'miercoles': True,
            'jueves': True, 'viernes': True, 'sabado': False, 'domingo': False,
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        hid = response.data['id']
        self.assertEqual(response.data['dias_semana'], ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes'])

        response = self.client.patch(f'/api/horarios/{hid}/', {'etiqueta': 'Extra nuevo'}, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['etiqueta'], 'Extra nuevo')

        response = self.client.delete(f'/api/horarios/{hid}/')
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)

    def test_no_admin_no_puede_mutar_horarios(self):
        self.client.force_authenticate(user=self.profesor)
        response = self.client.post('/api/horarios/', {
            'hora': '06:00', 'etiqueta': 'X',
            'lunes': True, 'martes': True, 'miercoles': True,
            'jueves': True, 'viernes': True, 'sabado': False, 'domingo': False,
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        response = self.client.delete(f'/api/horarios/{self.manana.id}/')
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        response = self.client.get('/api/horarios/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_lista_horarios_por_activo(self):
        response = self.client.get('/api/horarios/?activo=true')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(all(h['activo'] for h in response.data))
        ids = {h['id'] for h in response.data}
        self.assertIn(self.manana.id, ids)
        self.assertIn(self.sabado.id, ids)

    # ── Asignación de horarios habituales (M2M) ──

    def test_asignar_dos_horarios_habituales(self):
        deportista = self._crear_deportista()
        deportista.horarios.add(self.manana, self.sabado)
        self.assertEqual(deportista.horarios.count(), 2)

    def test_asignar_horarios_por_api_en_creacion(self):
        response = self.client.post('/api/deportistas/', {
            'nombre': 'Carlos', 'apellido': 'Ruiz',
            'fecha_nacimiento': '2010-05-15', 'activo': True,
            'club': self.club_a.id, 'horarios': [self.manana.id, self.sabado.id],
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        deportista = Deportista.objects.get(pk=response.data['id'])
        self.assertEqual(deportista.horarios.count(), 2)
        self.assertEqual(
            set(deportista.horarios.values_list('id', flat=True)),
            {self.manana.id, self.sabado.id},
        )

    def test_update_horarios_habituales_por_api(self):
        deportista = self._crear_deportista()
        deportista.horarios.add(self.manana)
        response = self.client.patch(f'/api/deportistas/{deportista.id}/', {
            'horarios_ids': [self.sabado.id],
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        deportista.refresh_from_db()
        self.assertEqual(
            set(deportista.horarios.values_list('id', flat=True)),
            {self.sabado.id},
        )
        detalle = self.client.get(f'/api/deportistas/{deportista.id}/')
        self.assertEqual(len(detalle.data['horarios_info']), 1)
        self.assertEqual(detalle.data['horarios_info'][0]['id'], self.sabado.id)

    # ── Precarga: deportistas por horario habitual ──

    def test_precarga_deportistas_por_horario(self):
        deportista_lm = self._crear_deportista(nombre='Ana')
        deportista_sab = self._crear_deportista(nombre='Luis')
        deportista_sin = self._crear_deportista(nombre='Solo')
        deportista_lm.horarios.add(self.manana, self.sabado)
        deportista_sab.horarios.add(self.sabado)
        deportista_sin.horarios.add(self.manana)

        response = self.client.get(f'/api/deportistas/por_horario/?horario={self.sabado.id}')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        ids = {d['id'] for d in response.data}
        self.assertEqual(ids, {deportista_lm.id, deportista_sab.id})
        self.assertNotIn(deportista_sin.id, ids)

    def test_precarga_horario_inexistente(self):
        response = self.client.get('/api/deportistas/por_horario/?horario=9999')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    # ── Toma de asistencia: lote con horario ──

    def _dias(self):
        """(lunes_pasado, dia_no_sabado) ancladas al día de la semana.

        No dependen del día del mes en que se corran:
        - `lunes_pasado`: día en que el horario 'Turno mañana' (L-V) SÍ aplica.
        - `dia_no_sabado`: día en que el horario 'Sábado' NO aplica (para el
          rechazo 400). Como el lunes no es sábado, sirve para ambos casos.
        Ambas fechas quedan en el pasado porque la API no permite registrar
        asistencia en el futuro.
        """
        from datetime import date
        hoy = timezone.localdate()
        lunes = hoy - timedelta(days=hoy.weekday())
        if lunes >= hoy:                # si hoy es lunes, usamos el lunes pasado
            lunes -= timedelta(days=7)
        return lunes, lunes

    def test_registrar_lote_con_horario(self):
        hoy, _ = self._dias()
        dep1 = self._crear_deportista(nombre='Ana')
        dep2 = self._crear_deportista(nombre='Luis', club=self.club_b)
        dep1.horarios.add(self.manana)
        dep2.horarios.add(self.manana)
        response = self.client.post('/api/asistencias/registrar_lote/', {
            'fecha': str(hoy), 'horario': self.manana.id,
            'registros': [
                {'deportista': dep1.id, 'presente': True},
                {'deportista': dep2.id, 'presente': False},
            ],
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['registros_creados'], 2)
        self.assertEqual(Asistencia.objects.filter(horario=self.manana).count(), 2)

    def test_deportistas_de_distintos_clubes_juntos_en_el_lote(self):
        hoy, _ = self._dias()
        dep1 = self._crear_deportista(nombre='Ana', club=self.club_a)
        dep2 = self._crear_deportista(nombre='Luis', club=self.club_b)
        dep3 = self._crear_deportista(nombre='Leo', club=self.club_a)
        dep1.horarios.add(self.manana)
        dep2.horarios.add(self.manana)
        response = self.client.post('/api/asistencias/registrar_lote/', {
            'fecha': str(hoy), 'horario': self.manana.id,
            'registros': [
                {'deportista': dep1.id, 'presente': True},
                {'deportista': dep2.id, 'presente': False},
                {'deportista': dep3.id, 'presente': True},
            ],
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        resumen = self.client.get(
            f'/api/asistencias/por_club_fecha/?club_id={self.club_a.id},{self.club_b.id}'
        )
        self.assertEqual(resumen.status_code, status.HTTP_200_OK)
        detalles = resumen.data[0]['detalles']
        self.assertEqual(len(detalles), 3)
        self.assertEqual(detalles[0]['horario'], self.manana.id)
        self.assertEqual(detalles[0]['horario_nombre'], str(self.manana))

    def test_excepcion_manual_deportista_sin_horario_habitual(self):
        hoy, _ = self._dias()
        dep_habitual = self._crear_deportista(nombre='Ana')
        dep_excepcion = self._crear_deportista(nombre='Leo')  # NO tiene el horario
        dep_habitual.horarios.add(self.manana)
        response = self.client.post('/api/asistencias/registrar_lote/', {
            'fecha': str(hoy), 'horario': self.manana.id,
            'registros': [
                {'deportista': dep_habitual.id, 'presente': True},
                {'deportista': dep_excepcion.id, 'presente': True, 'observaciones': 'Excepción del día'},
            ],
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(Asistencia.objects.filter(deportista=dep_excepcion).count(), 1)
        a = Asistencia.objects.get(deportista=dep_excepcion)
        self.assertEqual(a.horario, self.manana)
        self.assertTrue(a.presente)

    def test_registrar_con_horario_que_no_aplica_el_dia_rechaza_400(self):
        hoy, no_aplica = self._dias()
        dep = self._crear_deportista()
        response = self.client.post('/api/asistencias/registrar_lote/', {
            'fecha': str(no_aplica), 'horario': self.sabado.id,
            'registros': [{'deportista': dep.id, 'presente': True}],
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('horario', response.data)
        self.assertEqual(Asistencia.objects.count(), 0)

    def test_registrar_con_horario_desactivado_rechaza_400(self):
        hoy, _ = self._dias()
        dep = self._crear_deportista()
        self.manana.activo = False
        self.manana.save()
        response = self.client.post('/api/asistencias/registrar_lote/', {
            'fecha': str(hoy), 'horario': self.manana.id,
            'registros': [{'deportista': dep.id, 'presente': True}],
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(Asistencia.objects.count(), 0)

    def test_registrar_lote_no_duplica_mismo_deportista_fecha_horario(self):
        hoy, _ = self._dias()
        dep = self._crear_deportista()
        datos = {
            'fecha': str(hoy), 'horario': self.manana.id,
            'registros': [{'deportista': dep.id, 'presente': True}],
        }
        self.client.post('/api/asistencias/registrar_lote/', datos, format='json')
        response = self.client.post(
            '/api/asistencias/registrar_lote/', datos, format='json'
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(
            Asistencia.objects.filter(deportista=dep, fecha=hoy, horario=self.manana).count(),
            1,
        )

    def test_crear_asistencia_simple_con_horario(self):
        hoy, _ = self._dias()
        dep = self._crear_deportista()
        response = self.client.post('/api/asistencias/', {
            'deportista': dep.id, 'fecha': str(hoy), 'horario': self.manana.id,
            'presente': True,
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(Asistencia.objects.get(pk=response.data['id']).horario, self.manana)

    # ── Eliminar horario con asistencias → PROTECT ──

    def test_eliminar_horario_con_asistencias_rechazado(self):
        hoy, _ = self._dias()
        dep = self._crear_deportista()
        dep.horarios.add(self.manana)
        self.client.post('/api/asistencias/registrar_lote/', {
            'fecha': str(hoy), 'horario': self.manana.id,
            'registros': [{'deportista': dep.id, 'presente': True}],
        }, format='json')
        response = self.client.delete(f'/api/horarios/{self.manana.id}/')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertTrue(Horario.objects.filter(pk=self.manana.id).exists())

    def test_eliminar_horario_sin_asistencias_ok(self):
        horario_vacio = Horario.objects.create(
            hora=__import__('datetime').time(9, 0), etiqueta='Vacío',
            lunes=True, martes=True, miercoles=True,
            jueves=True, viernes=True, sabado=False, domingo=False,
        )
        response = self.client.delete(f'/api/horarios/{horario_vacio.id}/')
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(Horario.objects.filter(pk=horario_vacio.id).exists())

    # ── Buscador de excepciones (parámetro buscar) ──

    def test_busqueda_deportistas_por_nombre_apellido_cedula(self):
        ana = self._crear_deportista('Ana')
        self._crear_deportista('Luis')

        por_nombre = self.client.get('/api/deportistas/?buscar=Ana').data['results']
        self.assertEqual([d['id'] for d in por_nombre], [ana.id])

        por_apellido = self.client.get('/api/deportistas/?buscar=Pared').data['results']
        self.assertEqual(len(por_apellido), 2)

        por_cedula = self.client.get('/api/deportistas/?buscar=999').data['results']
        self.assertEqual(len(por_cedula), 0)

    def test_busqueda_no_encuentra_inactivos(self):
        ana = self._crear_deportista('Ana')
        ana.activo = False
        ana.save()
        response = self.client.get('/api/deportistas/?buscar=Ana&activo=true')
        self.assertEqual(response.data['results'], [])

    # ── Historial agrupado por fecha + horario ──

    def test_historial_agrupa_por_fecha_y_horario(self):
        hoy, _ = self._dias()
        dep_a = self._crear_deportista('Ana')
        dep_b = self._crear_deportista('Luis', club=self.club_b)
        for dep in (dep_a, dep_b):
            dep.horarios.add(self.manana)
        for dep in (dep_a, dep_b):
            self.client.post('/api/asistencias/registrar_lote/', {
                'fecha': str(hoy), 'horario': self.manana.id,
                'registros': [{'deportista': dep.id, 'presente': True}],
            }, format='json')

        sabado_pasado = hoy - timedelta(days=1)
        while sabado_pasado.weekday() != 5:
            sabado_pasado -= timedelta(days=1)
        self.client.post('/api/asistencias/registrar_lote/', {
            'fecha': str(sabado_pasado), 'horario': self.sabado.id,
            'registros': [{'deportista': dep_a.id, 'presente': False}],
        }, format='json')

        response = self.client.get(
            f'/api/asistencias/por_club_fecha/?club_id={self.club_a.id},{self.club_b.id}'
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 2)

        por_fecha = {d['fecha']: d for d in response.data}
        self.assertEqual(len(por_fecha[str(hoy)]['detalles']), 2)
        self.assertEqual(por_fecha[str(hoy)]['horario'], self.manana.id)
        self.assertIn('Turno mañana', por_fecha[str(hoy)]['horario_nombre'])
        self.assertEqual(len(por_fecha[str(sabado_pasado)]['detalles']), 1)
        self.assertEqual(por_fecha[str(sabado_pasado)]['horario'], self.sabado.id)
        self.assertIn('07:00', por_fecha[str(sabado_pasado)]['horario_nombre'])

    def test_historial_filtrado_por_horario(self):
        hoy, _ = self._dias()
        dep = self._crear_deportista('Ana')
        self.client.post('/api/asistencias/registrar_lote/', {
            'fecha': str(hoy), 'horario': self.manana.id,
            'registros': [{'deportista': dep.id, 'presente': True}],
        }, format='json')
        response = self.client.get(
            f'/api/asistencias/por_club_fecha/?club_id={self.club_a.id}&horario={self.sabado.id}'
        )
        self.assertEqual(response.data, [])



class MigracionDeportistasTest(APITestCase):
    """Atletas migrados que ya entrenaban antes de existir el sistema."""

    def setUp(self):
        self.admin = Usuario.objects.create_user(
            username='admin@test.com', email='admin@test.com',
            password='admin123', rol='admin'
        )
        self.profesor = Usuario.objects.create_user(
            username='prof@test.com', email='prof@test.com',
            password='prof123', rol='profesor'
        )
        self.club = Club.objects.create(nombre='Club Test', direccion='Dir', activo=True)

    def _payload(self, **extra):
        data = {
            'nombre': 'Migrado', 'apellido': 'Test',
            'fecha_nacimiento': '2012-05-15',
            'club': self.club.id,
        }
        data.update(extra)
        return data

    def test_admin_crea_nadador_con_fecha_historica(self):
        """Caso A: admin migra atleta con años de entrenamiento como 'Nadador'."""
        self.client.force_authenticate(user=self.admin)
        hace_anios = (timezone.localdate() - timedelta(days=365 * 3)).strftime('%Y-%m-%d')
        response = self.client.post('/api/deportistas/', self._payload(
            fecha_inicio_entrenamiento=hace_anios,
            es_novato='false',
        ))
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        dep = Deportista.objects.get(id=response.data['id'])
        self.assertFalse(dep.es_novato)
        self.assertIsNone(dep.fecha_entrada_novato)
        self.assertEqual(
            dep.fecha_inicio_entrenamiento.strftime('%Y-%m-%d'),
            hace_anios
        )

        detail = self.client.get(f'/api/deportistas/{dep.id}/')
        self.assertFalse(detail.data['requiere_revision_novato'])
        self.assertTrue(detail.data['estado_pago'])
        self.assertEqual(detail.data['meses_adeudados'], [])
        self.assertIsNone(detail.data['tiempo_en_novato'])

        pagar = self.client.post(
            f'/api/deportistas/{dep.id}/pagar/',
            {'monto': 50, 'mes_correspondiente': timezone.localdate().replace(day=1).isoformat()},
            format='json'
        )
        self.assertEqual(pagar.status_code, status.HTTP_400_BAD_REQUEST)

    def test_admin_crea_novato_migrado_sin_deuda_retroactiva(self):
        """Caso B: migrado que sigue en período de prueba. Deuda empieza HOY, no retroactiva."""
        self.client.force_authenticate(user=self.admin)
        hace_anios = (timezone.localdate() - timedelta(days=365 * 2)).strftime('%Y-%m-%d')
        response = self.client.post('/api/deportistas/', self._payload(
            fecha_inicio_entrenamiento=hace_anios,
            es_novato='true',
        ))
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        dep = Deportista.objects.get(id=response.data['id'])
        self.assertTrue(dep.es_novato)
        self.assertEqual(
            dep.fecha_inicio_entrenamiento.strftime('%Y-%m-%d'),
            hace_anios
        )
        self.assertIsNotNone(dep.fecha_entrada_novato)
        self.assertEqual(
            timezone.localtime(dep.fecha_entrada_novato).date(),
            timezone.localdate()
        )

        detail = self.client.get(f'/api/deportistas/{dep.id}/')
        meses = detail.data['meses_adeudados']
        primer_dia_mes = timezone.localdate().replace(day=1).isoformat()
        self.assertEqual(meses, [primer_dia_mes])

    def test_profesor_crea_deportista_con_comportamiento_automatico(self):
        """Caso C: profesor (no admin) mantiene el comportamiento de nacer novato hoy."""
        self.client.force_authenticate(user=self.profesor)
        response = self.client.post('/api/deportistas/', self._payload())
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        dep = Deportista.objects.get(id=response.data['id'])
        self.assertTrue(dep.es_novato)
        self.assertEqual(
            timezone.localtime(dep.fecha_inicio_entrenamiento).date(),
            timezone.localdate()
        )
        self.assertEqual(
            timezone.localtime(dep.fecha_entrada_novato).date(),
            timezone.localdate()
        )

    def test_profesor_no_puede_enviar_campos_de_admin(self):
        """Un profesor que intente enviar los campos admin recibe 403."""
        self.client.force_authenticate(user=self.profesor)
        response = self.client.post('/api/deportistas/', self._payload(
            fecha_inicio_entrenamiento='2019-01-01',
            es_novato='false',
        ))
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(Deportista.objects.count(), 0)

    def test_fecha_inicio_futura_rechazada(self):
        self.client.force_authenticate(user=self.admin)
        futura = (timezone.localdate() + timedelta(days=30)).strftime('%Y-%m-%d')
        response = self.client.post('/api/deportistas/', self._payload(
            fecha_inicio_entrenamiento=futura,
            es_novato='true',
        ))
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('fecha_inicio_entrenamiento', response.data)
        self.assertEqual(Deportista.objects.count(), 0)



class ZonaHorariaGuayaquilTest(APITestCase):
    """El negocio debe usar la fecha local de Guayaquil, no la fecha UTC."""

    FROZEN_UTC = datetime(2026, 11, 1, 3, 47, tzinfo=dt_timezone.utc)

    def setUp(self):
        self.admin = Usuario.objects.create_user(
            username='admin@test.com', email='admin@test.com',
            password='admin123', rol='admin'
        )
        self.client.force_authenticate(user=self.admin)
        self.club = Club.objects.create(nombre='Club TZ', direccion='Dir', activo=True)
        self.config = Tarifa.objects.create(monto_mensual=50.00, dia_limite_pagos=10)

    def _novato(self, entrada=None):
        persona = Persona.objects.create(
            nombre='TZ', apellido='Guayaquil',
            fecha_nacimiento=date(2009, 4, 10)
        )
        return Deportista.objects.create(
            persona=persona,
            club=self.club,
            es_novato=True,
            fecha_entrada_novato=entrada or timezone.make_aware(datetime(2026, 9, 1, 12, 0)),
        )

    def test_ultimo_dia_local_no_permite_pagar_mes_siguiente(self):
        novato = self._novato()
        with patch('django.utils.timezone.now', return_value=self.FROZEN_UTC):
            resp = self.client.post(
                f'/api/deportistas/{novato.id}/pagar/',
                {'monto': 50, 'mes_correspondiente': '2026-11-01'},
                format='json',
            )
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('mes_correspondiente', resp.data)

    def test_meses_adeudados_no_cuenta_el_mes_siguiente(self):
        novato = self._novato()
        with patch('django.utils.timezone.now', return_value=self.FROZEN_UTC):
            meses = novato.meses_adeudados()
            self.assertEqual(meses, [date(2026, 9, 1), date(2026, 10, 1)])
            self.assertNotIn(date(2026, 11, 1), meses)
            self.assertFalse(novato.pago_al_dia())

    def test_cobranza_y_dia_limite_usan_el_mes_local(self):
        self._novato()
        with patch('django.utils.timezone.now', return_value=self.FROZEN_UTC):
            resp = self.client.get('/api/pagos/cobranza/')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data['mes_actual'], '2026-10-01')
        self.assertEqual(resp.data['dia_limite_pagos'], 10)
        self.assertEqual(resp.data['morosos_actual'], 1)
        self.assertEqual(
            resp.data['results'][0]['meses_adeudados'],
            ['2026-09-01', '2026-10-01'],
        )

    def test_resumen_financiero_agrupa_pago_de_fin_de_mes_con_offset_fijo(self):
        """22:47 del 31 de octubre en Guayaquil sigue siendo octubre."""
        novato = self._novato()
        pago = PagoHistorial.objects.create(
            Deportista=novato,
            monto=50,
            usuario=self.admin,
            mes_correspondiente=date(2026, 10, 1),
        )
        PagoHistorial.objects.filter(pk=pago.pk).update(fecha_pago=self.FROZEN_UTC)
        with patch('django.utils.timezone.now', return_value=self.FROZEN_UTC):
            resp = self.client.get('/api/pagos/resumen_financiero/')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        por_mes = {item['mes']: float(item['total']) for item in resp.data['por_mes']}
        self.assertEqual(por_mes, {'2026-10': 50.0})




class MediaProtegidaTest(APITestCase):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls._tmp = tempfile.TemporaryDirectory()
        raiz = Path(cls._tmp.name)
        cls._media_root = raiz / 'media'
        cls._media_root.mkdir()
        (raiz / 'fuera.txt').write_bytes(b'fuera-de-media')

        cls._override = override_settings(
            MEDIA_ROOT=str(cls._media_root),
            DEBUG=False,
        )
        cls._override.enable()

    @classmethod
    def tearDownClass(cls):
        cls._override.disable()
        cls._tmp.cleanup()
        super().tearDownClass()

    def setUp(self):
        self.admin = Usuario.objects.create_user(
            username='admin-media@test.com',
            email='admin-media@test.com',
            password='admin123',
            rol='admin',
        )
        self.profesor = Usuario.objects.create_user(
            username='profesor-media@test.com',
            email='profesor-media@test.com',
            password='profesor123',
            rol='profesor',
        )
        persona = Persona.objects.create(
            nombre='Ana', apellido='Media',
            fecha_nacimiento=date(2012, 4, 10),
        )
        self.deportista = Deportista.objects.create(persona=persona)
        self.deportista.foto.save('foto.png', ContentFile(b'foto-privada'), save=True)

        self.pago = PagoHistorial.objects.create(
            Deportista=self.deportista,
            monto=50,
            mes_correspondiente=date(2026, 10, 1),
            usuario=self.admin,
        )
        self.pago.comprobante_imagen.save(
            'comprobante.png', ContentFile(b'comprobante-privado'), save=True
        )
        self.client.force_authenticate(user=self.admin)

    def test_admin_puede_ver_foto_y_comprobante_via_x_accel(self):
        casos = [
            (
                f'/api/deportistas/{self.deportista.id}/foto/',
                f'/protected-media/{self.deportista.foto.name}',
            ),
            (
                f'/api/pagos/{self.pago.id}/comprobante/',
                f'/protected-media/{self.pago.comprobante_imagen.name}',
            ),
        ]
        for url, x_accel in casos:
            with self.subTest(url=url):
                response = self.client.get(url)
                self.assertEqual(response.status_code, status.HTTP_200_OK)
                self.assertEqual(response['X-Accel-Redirect'], x_accel)
                self.assertEqual(response['Cache-Control'], 'private, no-store')
                self.assertEqual(response['X-Content-Type-Options'], 'nosniff')
                self.assertEqual(response['Content-Type'], 'image/png')
                self.assertEqual(response.content, b'')

    def test_profesor_puede_ver_foto_pero_no_comprobante(self):
        self.client.force_authenticate(user=self.profesor)

        foto = self.client.get(f'/api/deportistas/{self.deportista.id}/foto/')
        self.assertEqual(foto.status_code, status.HTTP_200_OK)

        comprobante = self.client.get(f'/api/pagos/{self.pago.id}/comprobante/')
        self.assertEqual(comprobante.status_code, status.HTTP_403_FORBIDDEN)

    def test_sin_sesion_no_puede_ver_archivos(self):
        self.client.force_authenticate(user=None)

        foto = self.client.get(f'/api/deportistas/{self.deportista.id}/foto/')
        comprobante = self.client.get(f'/api/pagos/{self.pago.id}/comprobante/')
        self.assertEqual(foto.status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertEqual(comprobante.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_archivo_inexistente_devuelve_404(self):
        Deportista.objects.filter(pk=self.deportista.pk).update(foto='')
        response = self.client.get(f'/api/deportistas/{self.deportista.id}/foto/')
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_no_permite_salir_de_media_root(self):
        Deportista.objects.filter(pk=self.deportista.pk).update(foto='../fuera.txt')
        response = self.client.get(f'/api/deportistas/{self.deportista.id}/foto/')
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    @override_settings(DEBUG=True)
    def test_debug_entrega_el_archivo_con_file_response(self):
        response = self.client.get(f'/api/deportistas/{self.deportista.id}/foto/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(response.streaming)
        self.assertEqual(b''.join(response.streaming_content), b'foto-privada')
        self.assertNotIn('X-Accel-Redirect', response)

    def test_serializers_usan_endpoints_protegidos(self):
        detalle = self.client.get(f'/api/deportistas/{self.deportista.id}/')
        self.assertEqual(detalle.status_code, status.HTTP_200_OK)
        self.assertNotIn('foto', detalle.data)
        self.assertEqual(
            detalle.data['foto_url'],
            f'/api/deportistas/{self.deportista.id}/foto/',
        )
        self.assertNotIn('/media/', detalle.data['foto_url'])

        pago = self.client.get(f'/api/pagos/{self.pago.id}/')
        self.assertEqual(pago.status_code, status.HTTP_200_OK)
        self.assertEqual(
            pago.data['comprobante_imagen'],
            f'/api/pagos/{self.pago.id}/comprobante/',
        )
        self.assertNotIn('/media/', pago.data['comprobante_imagen'])

    def test_logo_de_club_usa_url_relativa(self):
        club = Club.objects.create(nombre='Club Media Test')
        club.logo.save('logo.png', ContentFile(b'logo-publico'), save=True)
        self.deportista.club = club
        self.deportista.save(update_fields=['club'])

        detalle = self.client.get(f'/api/deportistas/{self.deportista.id}/')
        self.assertEqual(detalle.data['club_info']['logo_url'], club.logo.url)

        club_response = self.client.get(f'/api/clubes/{club.id}/')
        self.assertEqual(club_response.status_code, status.HTTP_200_OK)
        self.assertEqual(club_response.data['logo_url'], club.logo.url)
        self.assertTrue(club_response.data['logo_url'].startswith('/media/'))


class SeedDatosPruebaGuardTest(TestCase):
    """El seed destructivo solo debe correr con la confirmación explícita."""

    @override_settings(DEBUG=False)
    def test_rechaza_con_debug_false_sin_flag(self):
        with self.assertRaises(CommandError) as ctx:
            call_command('seed_datos_prueba')
        self.assertIn('--i-know-this-wipes-data', str(ctx.exception))

    @override_settings(DEBUG=True)
    def test_rechaza_con_motor_no_sqlite_sin_flag(self):
        with patch('api.management.commands.seed_datos_prueba.connection') as conn:
            conn.vendor = 'postgresql'
            with self.assertRaises(CommandError) as ctx:
                call_command('seed_datos_prueba')
        self.assertIn('--i-know-this-wipes-data', str(ctx.exception))

    @override_settings(DEBUG=False)
    def test_corre_con_flag_aunque_debug_sea_false(self):
        Usuario.objects.create_superuser(
            username='seed-admin',
            email='seed-admin@test.com',
            password='SeedAdmin2026!',
        )
        with patch.dict(os.environ, {'SEED_PROFESOR_PASSWORD': 'ProfesorTest2026!'}):
            call_command(
                'seed_datos_prueba',
                '--i-know-this-wipes-data',
                stdout=StringIO(),
            )
        self.assertTrue(Deportista.objects.exists())
        self.assertTrue(Tarifa.objects.exists())


class TresModalidadesPagoTest(APITestCase):
    def setUp(self):
        self.admin = Usuario.objects.create_user(
            username='modal-admin@test.com', email='modal-admin@test.com',
            password='admin123', rol='admin',
        )
        self.profesor = Usuario.objects.create_user(
            username='modal-prof@test.com', email='modal-prof@test.com',
            password='prof123', rol='profesor',
        )
        self.club = Club.objects.create(nombre='Club Modalidad', direccion='Dir', activo=True)
        self.base = {
            'nombre': 'Ana', 'apellido': 'Mora', 'fecha_nacimiento': '2015-04-10',
            'club': self.club.id,
        }

    def test_choices_son_exactamente_tres(self):
        self.assertEqual(
            [c[0] for c in Deportista.ModalidadPago.choices],
            ['MENSUAL', 'SEMANAL', 'POR_SESION'],
        )

    def test_admin_crea_con_cada_modalidad(self):
        self.client.force_authenticate(user=self.admin)
        for modalidad in ('MENSUAL', 'SEMANAL', 'POR_SESION'):
            data = {**self.base, 'modalidad_pago': modalidad}
            response = self.client.post('/api/deportistas/', data)
            self.assertEqual(response.status_code, status.HTTP_201_CREATED, response.data)
            self.assertEqual(response.data['modalidad_pago'], modalidad)

    def test_rechaza_modalidad_inexistente(self):
        self.client.force_authenticate(user=self.admin)
        response = self.client.post('/api/deportistas/', {**self.base, 'modalidad_pago': 'DIARIO'})
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('modalidad_pago', response.data)

    def test_profesor_no_puede_definir_modalidad_al_crear(self):
        self.client.force_authenticate(user=self.profesor)
        response = self.client.post('/api/deportistas/', {**self.base, 'modalidad_pago': 'SEMANAL'})
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_admin_actualiza_modalidad_y_profesor_no(self):
        self.client.force_authenticate(user=self.admin)
        created = self.client.post('/api/deportistas/', self.base)
        dep_id = created.data['id']

        self.client.force_authenticate(user=self.profesor)
        response = self.client.patch(f'/api/deportistas/{dep_id}/', {'modalidad_pago': 'SEMANAL'})
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

        self.client.force_authenticate(user=self.admin)
        response = self.client.patch(f'/api/deportistas/{dep_id}/', {'modalidad_pago': 'POR_SESION'})
        self.assertEqual(response.status_code, status.HTTP_200_OK, response.data)
        self.assertEqual(response.data['modalidad_pago'], 'POR_SESION')

