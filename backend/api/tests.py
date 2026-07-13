from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APITestCase
from rest_framework import status
from datetime import date, timedelta

from .models import Usuario, Deportista, Tiempo, ConfigPago


class DeportistaModelTest(TestCase):
    def setUp(self):
        self.deportista = Deportista.objects.create(
            nombre="Juan",
            apellido="Perez",
            fecha_nacimiento=date(2010, 5, 15)
        )

    def test_calcular_edad(self):
        self.assertEqual(self.deportista.get_edad(), 16)

    def test_calcular_categoria(self):
        self.assertEqual(self.deportista.get_categoria(), '15-17')

    def test_categoria_menor_6(self):
        self.deportista.fecha_nacimiento = date.today() - timedelta(days=365 * 4)
        self.deportista.save()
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
            'fecha_nacimiento': date.today() + timedelta(days=30)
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


class DeportistaAPITest(APITestCase):
    def setUp(self):
        self.admin = Usuario.objects.create_user(
            username='admin@test.com',
            email='admin@test.com',
            password='admin123',
            rol='admin'
        )
        self.client.force_authenticate(user=self.admin)
        self.deportista = Deportista.objects.create(
            nombre="Juan",
            apellido="Perez",
            fecha_nacimiento=date(2010, 5, 15)
        )

    def test_listar_deportistas(self):
        response = self.client.get('/api/deportistas/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_crear_deportista(self):
        data = {
            'nombre': 'Maria',
            'apellido': 'Garcia',
            'fecha_nacimiento': '2015-03-20'
        }
        response = self.client.post('/api/deportistas/', data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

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
        self.deportista = Deportista.objects.create(
            nombre="Juan",
            apellido="Perez",
            fecha_nacimiento=date(2010, 5, 15)
        )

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
