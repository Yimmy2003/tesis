import datetime
import os
import unicodedata
from decimal import Decimal

from django.conf import settings
from django.core.management import call_command
from django.core.management.base import BaseCommand, CommandError
from django.db import connection, transaction
from django.db.models import Q
from django.utils import timezone

from api.models import (
    Asistencia,
    Categoria,
    Club,
    Competencia,
    Tarifa,
    Deportista,
    Horario,
    PagoHistorial,
    ParticipacionCompetencia,
    PertenenciaSocioClub,
    Persona,
    Representante,
    Socio,
    SocioDeportista,
    Tiempo,
    Usuario,
)


DEPORTISTAS = [
    ('Carlos', 'Paz Mendoza', 12, 'delfines', True, 'al_dia', 'O+', 'Sin antecedentes relevantes'),
    ('Ana Lucía', 'Paz Mendoza', 9, 'delfines', True, 'debe1', 'A+', 'Alergia leve al cloro'),
    ('Mateo', 'Paz Mendoza', 16, 'mantarrayas', False, None, 'B+', 'Nadador federado desde 2023'),
    ('Luis', 'Torres Villacís', 14, 'mantarrayas', True, 'al_dia', 'O-', 'Sin antecedentes relevantes'),
    ('Sebastián', 'Torres Villacís', 11, 'delfines', True, 'debe2', 'A-', 'Asma controlada con inhalador'),
    ('Isabela', 'Torres Villacís', 17, 'mantarrayas', False, None, 'AB+', 'Especialista en velocidad'),
    ('Diego', 'Jaramillo Cevallos', 8, 'delfines', True, 'debe3', 'O+', 'Inició en escuela formativa'),
    ('Camila', 'Jaramillo Cevallos', 10, 'delfines', True, 'al_dia', 'A+', 'Sin antecedentes relevantes'),
    ('Martina', 'Suárez Rojas', 7, 'escuela', True, 'debe2', 'B-', 'Sin antecedentes relevantes'),
    ('Joaquín', 'Suárez Rojas', 13, 'mantarrayas', True, 'al_dia', 'O+', 'Mejor marca personal en 50m libre'),
    ('Emilia', 'Almeida', 6, 'escuela', True, 'debe1', 'A+', 'Adaptación inicial al medio acuático'),
    ('Valentina', 'Rojas', 4, 'escuela', True, 'debe3', 'O+', 'Categoría menor, clase recreativa'),
    ('Santiago', 'Vera', 5, 'escuela', True, 'al_dia', 'A-', 'Sin antecedentes relevantes'),
    ('Renata', 'Cedeño', 6, 'escuela', True, 'debe2', 'B+', 'Sin antecedentes relevantes'),
    ('Emilio', 'Zambrano', 7, 'delfines', True, 'al_dia', 'O-', 'Muy buena flotación'),
    ('Paula', 'Intriago', 8, 'escuela', True, 'debe1', 'AB+', 'Sin antecedentes relevantes'),
    ('Nicolás', 'Bravo', 9, 'mantarrayas', True, 'debe3', 'A+', 'Trabajo técnico de respiración'),
    ('Samantha', 'Loor', 10, 'delfines', True, 'al_dia', 'O+', 'Sin antecedentes relevantes'),
    ('Thiago', 'Mendoza', 11, 'mantarrayas', True, 'debe2', 'B-', 'Lesión leve de hombro en recuperación'),
    ('Doménica', 'Palacios', 12, 'delfines', True, 'al_dia', 'A+', 'Sin antecedentes relevantes'),
    ('Aarón', 'Moreira', 13, 'mantarrayas', True, 'debe3', 'O-', 'Sin antecedentes relevantes'),
    ('Zoe', 'Cedeño', 14, 'delfines', True, 'al_dia', 'AB-', 'Especialista en espalda'),
    ('Juan Pablo', 'Macías', 15, 'mantarrayas', False, None, 'A-', 'Competidor regional'),
    ('María Fernanda', 'Cedeño', 16, 'delfines', True, 'debe1', 'O+', 'Sin antecedentes relevantes'),
    ('Kevin', 'Loor', 17, 'mantarrayas', False, None, 'B+', 'Competidor nacional juvenil'),
    ('Andrea', 'Villamar', 13, 'delfines', True, 'al_dia', 'A+', 'Sin antecedentes relevantes'),
    ('Bruno', 'Salazar', 14, 'liga', False, None, 'O+', 'Deportista de la liga cantonal'),
    ('Carla', 'Mendoza', 15, 'liga', False, None, 'A-', 'Deportista de la liga cantonal'),
    ('Damián', 'Ponce', 16, 'liga', False, None, 'B+', 'Deportista de la liga cantonal'),
    ('Elena', 'Anchundia', 17, 'liga', False, None, 'AB+', 'Deportista de la liga cantonal'),
    ('Fabián', 'Delgado', 18, 'liga', False, None, 'O-', 'Deportista de la liga cantonal'),
    ('Génesis', 'Bravo', 19, 'delfines', False, None, 'A+', 'Entrena con el grupo competitivo'),
    ('Hugo', 'Cedeño', 20, 'mantarrayas', False, None, 'B-', 'Especialista en pecho'),
    ('Irene', 'Vélez', 21, 'liga', False, None, 'O+', 'Deportista de la liga cantonal'),
    ('Jorge', 'Palacios', 22, 'delfines', False, None, 'A-', 'Apoya como nadador y asistente'),
    ('Karina', 'Loor', 24, 'mantarrayas', False, None, 'AB+', 'Categoría mayores'),
    ('Sofía', 'Delgado', 19, 'delfines', False, None, 'O+', 'Deportista y socia del club'),
    ('Daniel', 'Orellana', 24, 'mantarrayas', False, None, 'B+', 'Deportista y socio del club'),
    ('Gabriela', 'Cevallos', 28, 'mantarrayas', False, None, 'A+', 'Deportista y socia retirada del club'),
    ('Leonardo', 'Mero', 25, 'liga', False, None, 'O-', 'Categoría mayores de la liga'),
    ('Mónica', 'Cedeño', 32, 'liga', False, None, 'A+', 'Categoría master de la liga'),
    ('Nelson', 'Bravo', 40, 'liga', False, None, 'B+', 'Deportista master inactivo'),
    ('Oliva', 'Mendoza', 12, 'escuela', True, 'debe3', 'A-', 'Sin antecedentes relevantes'),
    ('Pablo', 'Intriago', 10, 'escuela', True, 'debe1', 'O+', 'Sin antecedentes relevantes'),
    ('Queren', 'Loor', 11, 'escuela', True, 'al_dia', 'B+', 'Sin antecedentes relevantes'),
    ('Rodrigo', 'Cedeño', 14, 'mantarrayas', True, 'debe2', 'AB-', 'Sin antecedentes relevantes'),
]

SOCIOS_EXTERNOS = [
    ('Roberto', 'Paz', 42, 'delfines'),
    ('Carmen', 'Mendoza', 40, 'delfines'),
    ('Fernando', 'Villacís', 46, 'mantarrayas'),
    ('Rosa', 'Torres', 44, 'mantarrayas'),
    ('Miguel', 'Jaramillo', 55, 'delfines'),
    ('Lucía', 'Cevallos', 52, 'delfines'),
    ('Patricia', 'Almeida', 45, 'escuela'),
]

SOCIOS_DEPORTISTAS = ['Sofía Delgado', 'Daniel Orellana', 'Gabriela Cevallos']

VINCULOS = [
    ('Roberto Paz', 'Carlos Paz Mendoza', 'PADRE', True),
    ('Carmen Mendoza', 'Carlos Paz Mendoza', 'MADRE', False),
    ('Roberto Paz', 'Ana Lucía Paz Mendoza', 'PADRE', False),
    ('Carmen Mendoza', 'Ana Lucía Paz Mendoza', 'MADRE', True),
    ('Roberto Paz', 'Mateo Paz Mendoza', 'PADRE', True),
    ('Carmen Mendoza', 'Mateo Paz Mendoza', 'MADRE', False),
    ('Fernando Villacís', 'Luis Torres Villacís', 'PADRE', True),
    ('Rosa Torres', 'Luis Torres Villacís', 'MADRE', False),
    ('Fernando Villacís', 'Sebastián Torres Villacís', 'PADRE', False),
    ('Rosa Torres', 'Sebastián Torres Villacís', 'MADRE', True),
    ('Fernando Villacís', 'Isabela Torres Villacís', 'PADRE', True),
    ('Rosa Torres', 'Isabela Torres Villacís', 'MADRE', False),
    ('Miguel Jaramillo', 'Diego Jaramillo Cevallos', 'ABUELO', True),
    ('Lucía Cevallos', 'Diego Jaramillo Cevallos', 'ABUELO', False),
    ('Miguel Jaramillo', 'Camila Jaramillo Cevallos', 'ABUELO', False),
    ('Lucía Cevallos', 'Camila Jaramillo Cevallos', 'ABUELO', True),
    ('Patricia Almeida', 'Emilia Almeida', 'MADRE', True),
    ('Sofía Delgado', 'Sofía Delgado', 'PROPIO', True),
    ('Daniel Orellana', 'Daniel Orellana', 'PROPIO', True),
    ('Gabriela Cevallos', 'Gabriela Cevallos', 'PROPIO', True),
]

HORARIOS = [
    ('matutino', datetime.time(5, 30), 'Turno matutino', ['lunes', 'miercoles', 'viernes']),
    ('vespertino', datetime.time(16, 30), 'Turno vespertino', ['martes', 'jueves']),
    ('sabatino', datetime.time(8, 0), 'Entrenamiento sabatino', ['sabado']),
    (
        'competitivo',
        datetime.time(18, 0),
        'Grupo competitivo',
        ['lunes', 'martes', 'miercoles', 'jueves', 'viernes'],
    ),
]

ASIGNACION_HORARIOS = [
    ['matutino'],
    ['vespertino'],
    ['sabatino'],
    ['competitivo'],
    ['matutino', 'sabatino'],
    ['vespertino', 'sabatino'],
]

CATEGORIAS = [
    ('menor', 0, 5, 'Menores de 6 años'),
    ('6', 6, 6, 'Categoría 6 años'),
    ('7', 7, 7, 'Categoría 7 años'),
    ('8', 8, 8, 'Categoría 8 años'),
    ('9', 9, 9, 'Categoría 9 años'),
    ('10', 10, 10, 'Categoría 10 años'),
    ('11', 11, 11, 'Categoría 11 años'),
    ('12', 12, 12, 'Categoría 12 años'),
    ('13-14', 13, 14, 'Categoría 13 a 14 años'),
    ('15-17', 15, 17, 'Categoría 15 a 17 años'),
    ('18-24', 18, 24, 'Categoría 18 a 24 años'),
    ('25+', 25, None, 'Categoría 25 años en adelante'),
]

DIRECCIONES = [
    'Av. 4 de Noviembre 123, Manta',
    'Calle 13 y Av. 24, Manta',
    'Barrio Santa Martha, Manta',
    'Av. Flavio Reyes 456, Manta',
    'Ciudadela Universitaria, Manta',
    'Calle 20 de Mayo 789, Montecristi',
    'Av. Manabí 321, Portoviejo',
    'Barrio San Mateo, Manta',
    'Calle Tarqui 654, Manta',
    'Av. Circunvalación 987, Manta',
]

PADRES_GENERICOS = [
    ('Jorge', 'Zambrano', 'Padre'),
    ('María', 'Vélez', 'Madre'),
    ('Carlos', 'Mero', 'Padre'),
    ('Ana', 'Ponce', 'Madre'),
    ('Luis', 'Anchundia', 'Padre'),
    ('Rosa', 'Salazar', 'Madre'),
    ('Pedro', 'Macías', 'Padre'),
    ('Elena', 'Bravo', 'Madre'),
]

EMERGENCIAS = [
    ('Patricia', 'Mero', 'Tía'),
    ('Gonzalo', 'Ponce', 'Tío'),
    ('Verónica', 'Salazar', 'Vecina'),
    ('Mauricio', 'Anchundia', 'Abuelo'),
    ('Silvia', 'Bravo', 'Tía'),
    ('Óscar', 'Macías', 'Tío'),
]


def _sin_acentos(texto):
    normalizado = unicodedata.normalize('NFKD', texto).encode('ascii', 'ignore').decode()
    limpio = ''.join(c if c.isalnum() else '.' for c in normalizado.lower())
    while '..' in limpio:
        limpio = limpio.replace('..', '.')
    return limpio.strip('.')


def _calcular_cedula(secuencia):
    base = f'13{secuencia:07d}'
    coeficientes = [2, 1, 2, 1, 2, 1, 2, 1, 2]
    suma = 0
    for digito, coeficiente in zip(base, coeficientes):
        producto = int(digito) * coeficiente
        if producto >= 10:
            producto -= 9
        suma += producto
    verificador = (10 - (suma % 10)) % 10
    return f'{base}{verificador}'


def _fecha_nacimiento(hoy, edad, indice):
    mes = (indice * 5) % 12 + 1
    dia = (indice * 7) % 27 + 1
    anio = hoy.year - edad
    if (mes, dia) > (hoy.month, hoy.day):
        anio -= 1
    return datetime.date(anio, mes, dia)


def _telefono(indice):
    return f'09{80000000 + indice * 137:08d}'


def _correo(nombre, apellido, indice):
    return f'{_sin_acentos(nombre)}.{_sin_acentos(apellido.split()[0])}{indice:02d}@correo.ec'


def _aware(fecha, hora=8, minuto=0):
    return timezone.make_aware(datetime.datetime.combine(fecha, datetime.time(hora, minuto)))


def _fecha_no_futura(fecha, hora, minuto, ahora):
    valor = _aware(fecha, hora, minuto)
    tope = ahora - datetime.timedelta(minutes=5)
    return min(valor, tope)


def _sumar_meses(fecha, meses):
    total = fecha.year * 12 + (fecha.month - 1) + meses
    return datetime.date(total // 12, total % 12 + 1, 1)


def _meses_entre(inicio, fin):
    meses = []
    actual = inicio.replace(day=1)
    fin = fin.replace(day=1)
    while actual <= fin:
        meses.append(actual)
        actual = _sumar_meses(actual, 1)
    return meses


def _tiempo_estimado(distancia, estilo, edad, semilla):
    factores = {
        'libre': 1.0,
        'espalda': 1.12,
        'pecho': 1.25,
        'mariposa': 1.08,
        'combinado': 1.4,
    }
    base = distancia * factores.get(estilo, 1.1) * (0.55 + 0.012 * max(0, edad - 8))
    return round(base + (semilla % 11) * 0.37, 2)


class Command(BaseCommand):
    help = (
        'Borra todos los datos de negocio y recarga un dataset realista completo. '
        'Mantiene los superusuarios y usa ADMIN_PASSWORD para el admin si hace falta.'
    )

    def add_arguments(self, parser):
        parser.add_argument(
            '--i-know-this-wipes-data',
            action='store_true',
            help='Borra los datos aunque DEBUG sea False o el motor no sea SQLite.',
        )

    def handle(self, *args, **options):
        wipe = options['i_know_this_wipes_data']
        if not settings.DEBUG and not wipe:
            raise CommandError(
                'Este comando borra datos y DEBUG es False. '
                'Usa --i-know-this-wipes-data solo si estás seguro.'
            )
        if connection.vendor != 'sqlite' and not wipe:
            raise CommandError(
                'Este comando borra datos y solo está permitido en SQLite. '
                'Usa --i-know-this-wipes-data solo si estás seguro.'
            )
        if not os.environ.get('SEED_PROFESOR_PASSWORD'):
            raise CommandError(
                'Debes definir SEED_PROFESOR_PASSWORD antes de ejecutar el seed.'
            )

        self.admin_email = os.environ.get('ADMIN_EMAIL', 'admin@aqua.com').strip().lower()
        self.cedula_secuencia = 1000000
        self.deportistas = {}
        self.perfiles = {}
        self.socios = {}

        hoy = timezone.localdate()

        with transaction.atomic():
            eliminados = self._reset()
            admin = self._obtener_admin()
            self._crear_categorias()
            clubes = self._crear_clubes()
            self._crear_deportistas(hoy, clubes)
            self._crear_socios(clubes, admin)
            self._crear_vinculos()
            self._crear_representantes()
            horarios = self._crear_horarios()
            self._asignar_horarios(horarios)
            config = self._crear_config()
            self._crear_pagos(admin, config, hoy)
            profesores = self._crear_profesores()
            self._crear_asistencias(horarios, [admin, *profesores], hoy)
            self._crear_tiempos(admin)
            self._crear_competencias(clubes, admin, hoy)
            self._resumen(eliminados, admin, profesores, config)

    def _nueva_cedula(self):
        cedula = _calcular_cedula(self.cedula_secuencia)
        self.cedula_secuencia += 1
        return cedula

    def _reset(self):
        consultas = [
            ('Participaciones', ParticipacionCompetencia.objects.all()),
            ('Competencias', Competencia.objects.all()),
            ('Tiempos', Tiempo.objects.all()),
            ('Asistencias', Asistencia.objects.all()),
            ('Pagos', PagoHistorial.objects.all()),
            ('Vínculos socio-deportista', SocioDeportista.objects.all()),
            ('Representantes', Representante.objects.all()),
            ('Pertenencias socio-club', PertenenciaSocioClub.objects.all()),
            ('Socios', Socio.objects.all()),
            ('Deportistas', Deportista.objects.all()),
            ('Horarios', Horario.objects.all()),
            ('Clubes', Club.objects.all()),
            ('Personas', Persona.objects.all()),
            ('Categorías', Categoria.objects.all()),
            ('Configuración de pago', Tarifa.objects.all()),
        ]
        eliminados = {}
        for nombre, consulta in consultas:
            eliminados[nombre] = consulta.count()
            consulta.delete()

        conservar = Q(is_superuser=True) | Q(email=self.admin_email)
        usuarios = Usuario.objects.exclude(conservar)
        eliminados['Usuarios de prueba'] = usuarios.count()
        usuarios.delete()
        return eliminados

    def _obtener_admin(self):
        if os.environ.get('ADMIN_PASSWORD'):
            call_command('create_admin')

        admin = Usuario.objects.filter(is_superuser=True).order_by('id').first()
        if admin is None:
            raise CommandError(
                'No existe un administrador. Define ADMIN_PASSWORD y ejecuta el seed de nuevo.'
            )
        return admin

    def _crear_categorias(self):
        for nombre, edad_min, edad_max, descripcion in CATEGORIAS:
            Categoria.objects.create(
                nombre=nombre,
                edad_min=edad_min,
                edad_max=edad_max,
                descripcion=descripcion,
            )
        self.stdout.write(f'Categorías creadas: {len(CATEGORIAS)}')

    def _crear_clubes(self):
        datos = [
            ('delfines', 'Club Delfines del Pacífico', 'Club formativo y competitivo de Manta.', False),
            ('mantarrayas', 'Club Mantarrayas de Manta', 'Club con enfoque en categorías juveniles.', False),
            ('escuela', 'Escuela Formativa Aqua Kids', 'Escuela de iniciación acuática para niños.', False),
            ('liga', 'Liga Cantonal de Natación de Manabí', 'Liga cantonal con deportistas federados.', True),
        ]
        clubes = {}
        for clave, nombre, descripcion, liga in datos:
            clubes[clave] = Club.objects.create(
                nombre=nombre,
                descripcion=descripcion,
                direccion=DIRECCIONES[len(clubes) % len(DIRECCIONES)],
                telefono=_telefono(900 + len(clubes)),
                email=f'{_sin_acentos(clave)}@clubesnatacion.ec',
                activo=True,
                es_liga_cantonal=liga,
            )
        self.stdout.write(f'Clubes creados: {len(clubes)}')
        return clubes

    def _crear_deportistas(self, hoy, clubes):
        contadores = {'al_dia': 0, 'debe1': 0, 'debe2': 0, 'debe3': 0}
        opciones_meses = {
            'al_dia': [0, 1, 2, 4, 7, 1, 3, 2, 5, 8, 2],
            'debe1': [3, 4, 5, 6, 2],
            'debe2': [5, 6, 8, 7, 5],
            'debe3': [9, 10, 12, 14, 11],
        }
        ahora = timezone.localtime()

        for indice, (nombre, apellido, edad, club_clave, novato, perfil, sangre, observaciones) in enumerate(
            DEPORTISTAS, start=1
        ):
            persona = Persona.objects.create(
                cedula=self._nueva_cedula(),
                nombre=nombre,
                apellido=apellido,
                fecha_nacimiento=_fecha_nacimiento(hoy, edad, indice),
                email=_correo(nombre, apellido, indice),
                telefono=_telefono(indice),
                direccion=DIRECCIONES[indice % len(DIRECCIONES)],
            )

            if novato:
                meses = opciones_meses[perfil][contadores[perfil] % len(opciones_meses[perfil])]
                contadores[perfil] += 1
                entrada = ahora - datetime.timedelta(days=meses * 30 + indice % 15)
                inicio = entrada
                fecha_entrada_novato = entrada
            else:
                inicio = ahora - datetime.timedelta(days=365 * 2 + indice * 11)
                fecha_entrada_novato = None

            deportista = Deportista.objects.create(
                persona=persona,
                club=clubes[club_clave],
                fecha_inicio_entrenamiento=inicio,
                fecha_entrada_novato=fecha_entrada_novato,
                es_novato=novato,
                estado_pago=not novato,
                activo=not (nombre == 'Nelson' and apellido == 'Bravo'),
                tipo_sangre=sangre,
                observaciones_medicas=observaciones,
            )

            clave = f'{nombre} {apellido}'
            self.deportistas[clave] = deportista
            self.perfiles[clave] = perfil

        self.stdout.write(f'Deportistas creados: {len(self.deportistas)}')

    def _crear_socios(self, clubes, admin):
        for indice, (nombre, apellido, edad, club_clave) in enumerate(SOCIOS_EXTERNOS, start=100):
            persona = Persona.objects.create(
                cedula=self._nueva_cedula(),
                nombre=nombre,
                apellido=apellido,
                fecha_nacimiento=_fecha_nacimiento(timezone.localdate(), edad, indice),
                email=_correo(nombre, apellido, indice),
                telefono=_telefono(indice),
                direccion=DIRECCIONES[indice % len(DIRECCIONES)],
            )
            socio = Socio.objects.create(
                persona=persona,
                estado=Socio.Estado.ACTIVO,
                registrado_por=admin,
            )
            self._registrar_pertenencia(socio, clubes[club_clave], PertenenciaSocioClub.Estado.ACTIVO)
            self.socios[f'{nombre} {apellido}'] = {
                'socio': socio,
                'persona': persona,
            }

        for clave in SOCIOS_DEPORTISTAS:
            deportista = self.deportistas[clave]
            inactivo = clave == 'Gabriela Cevallos'
            socio = Socio.objects.create(
                persona=deportista.persona,
                estado=Socio.Estado.INACTIVO if inactivo else Socio.Estado.ACTIVO,
                motivo_retiro='Cambio de domicilio fuera de la ciudad' if inactivo else '',
                registrado_por=admin,
            )
            estado = PertenenciaSocioClub.Estado.INACTIVO if inactivo else PertenenciaSocioClub.Estado.ACTIVO
            self._registrar_pertenencia(socio, deportista.club, estado, cerrada=inactivo)
            self.socios[clave] = {
                'socio': socio,
                'persona': deportista.persona,
            }

        roberto = self.socios['Roberto Paz']['socio']
        self._registrar_pertenencia(roberto, clubes['mantarrayas'], PertenenciaSocioClub.Estado.ACTIVO)

        self.stdout.write(f'Socios creados: {len(self.socios)}')

    def _registrar_pertenencia(self, socio, club, estado, cerrada=False):
        hoy = timezone.localdate()
        pertenencia = PertenenciaSocioClub.objects.create(socio=socio, club=club, estado=estado)
        inicio = hoy - datetime.timedelta(days=900 + socio.id * 3)
        fin = hoy - datetime.timedelta(days=60) if cerrada else None
        PertenenciaSocioClub.objects.filter(pk=pertenencia.pk).update(
            fecha_inicio=inicio,
            fecha_fin=fin,
        )
        pertenencia.refresh_from_db()
        return pertenencia

    def _crear_vinculos(self):
        for socio_clave, deportista_clave, tipo, principal in VINCULOS:
            info = self.socios[socio_clave]
            deportista = self.deportistas[deportista_clave]
            pertenencias = list(info['socio'].pertenencias.all())
            pertenencia = next(
                (p for p in pertenencias if p.club_id == deportista.club_id),
                pertenencias[0],
            )
            activo = (
                info['socio'].estado == Socio.Estado.ACTIVO
                and pertenencia.estado == PertenenciaSocioClub.Estado.ACTIVO
            )
            SocioDeportista.objects.create(
                socio=pertenencia,
                deportista=deportista,
                tipo_responsabilidad=tipo,
                es_responsable_principal=principal,
                activo=activo,
            )
        self.stdout.write(f'Vínculos socio-deportista creados: {len(VINCULOS)}')

    def _crear_representantes(self):
        familiares = {}
        for socio_clave, deportista_clave, tipo, _principal in VINCULOS:
            if tipo == 'PROPIO':
                continue
            familiares.setdefault(deportista_clave, []).append((socio_clave, tipo))

        creados = 0
        for indice, (clave, deportista) in enumerate(self.deportistas.items(), start=1):
            if deportista.get_edad() >= 18:
                continue

            parientes = familiares.get(clave, [])
            if parientes:
                socio_clave, tipo = parientes[0]
                persona = self.socios[socio_clave]['persona']
                self._crear_representante(
                    deportista,
                    Representante.TipoRepresentante.LEGAL,
                    persona.nombre,
                    persona.apellido,
                    persona.telefono,
                    persona.email,
                    tipo.capitalize(),
                    True,
                )
                creados += 1
                if len(parientes) > 1:
                    socio_clave, tipo = parientes[1]
                    persona = self.socios[socio_clave]['persona']
                    self._crear_representante(
                        deportista,
                        Representante.TipoRepresentante.LEGAL,
                        persona.nombre,
                        persona.apellido,
                        persona.telefono,
                        persona.email,
                        tipo.capitalize(),
                        False,
                    )
                    creados += 1
            else:
                nombre, apellido, relacion = PADRES_GENERICOS[indice % len(PADRES_GENERICOS)]
                self._crear_representante(
                    deportista,
                    Representante.TipoRepresentante.LEGAL,
                    nombre,
                    apellido,
                    _telefono(300 + indice),
                    f'{_sin_acentos(nombre)}.{_sin_acentos(apellido)}@familiar.ec',
                    relacion,
                    True,
                )
                creados += 1
                if indice % 2 == 0:
                    nombre, apellido, relacion = PADRES_GENERICOS[(indice + 3) % len(PADRES_GENERICOS)]
                    self._crear_representante(
                        deportista,
                        Representante.TipoRepresentante.LEGAL,
                        nombre,
                        apellido,
                        _telefono(400 + indice),
                        f'{_sin_acentos(nombre)}.{_sin_acentos(apellido)}@familiar.ec',
                        relacion,
                        False,
                    )
                    creados += 1

            nombre, apellido, relacion = EMERGENCIAS[indice % len(EMERGENCIAS)]
            self._crear_representante(
                deportista,
                Representante.TipoRepresentante.EMERGENCIA,
                nombre,
                apellido,
                _telefono(500 + indice),
                f'{_sin_acentos(nombre)}.{_sin_acentos(apellido)}@emergencia.ec',
                relacion,
                False,
            )
            creados += 1

        self.stdout.write(f'Representantes creados: {creados}')

    def _crear_representante(self, deportista, tipo, nombre, apellido, telefono, email, relacion, principal):
        Representante.objects.create(
            deportista=deportista,
            tipo=tipo,
            nombre=nombre,
            apellido=apellido,
            telefono=telefono,
            email=email,
            relacion=relacion,
            es_principal=principal,
        )

    def _crear_horarios(self):
        horarios = {}
        for clave, hora, etiqueta, dias in HORARIOS:
            horarios[clave] = Horario.objects.create(
                hora=hora,
                etiqueta=etiqueta,
                activo=True,
                lunes='lunes' in dias,
                martes='martes' in dias,
                miercoles='miercoles' in dias,
                jueves='jueves' in dias,
                viernes='viernes' in dias,
                sabado='sabado' in dias,
                domingo='domingo' in dias,
            )
        self.stdout.write(f'Horarios creados: {len(horarios)}')
        return horarios

    def _asignar_horarios(self, horarios):
        for indice, deportista in enumerate(self.deportistas.values()):
            if deportista.club.es_liga_cantonal:
                claves = ['competitivo']
            else:
                claves = ASIGNACION_HORARIOS[indice % len(ASIGNACION_HORARIOS)]
            deportista.horarios.set([horarios[clave] for clave in claves])

    def _crear_config(self):
        config, _ = Tarifa.objects.update_or_create(
            singleton=True,
            defaults={'monto_mensual': Decimal('30.00'), 'dia_limite_pagos': 10, 'activa': True},
        )
        return config

    def _crear_pagos(self, admin, config, hoy):
        tarifa = config.monto_mensual
        hoy_mes = hoy.replace(day=1)
        ahora = timezone.localtime()
        anulables = []
        total = 0

        for indice, (clave, deportista) in enumerate(self.deportistas.items()):
            perfil = self.perfiles[clave]
            if perfil is None:
                continue

            inicio = timezone.localtime(deportista.fecha_entrada_novato).date().replace(day=1)
            meses = _meses_entre(inicio, hoy_mes)
            if perfil == 'al_dia':
                pagados = meses
            elif perfil == 'debe1':
                pagados = meses[:-1]
            elif perfil == 'debe2':
                pagados = meses[:-2]
            else:
                pagados = meses[:-3]

            for posicion, mes in enumerate(pagados):
                metodo = (
                    PagoHistorial.MetodoPago.TRANSFERENCIA
                    if (indice + posicion) % 3 == 0
                    else PagoHistorial.MetodoPago.EFECTIVO
                )
                comprobante = f'TRF-{mes.year}{mes.month:02d}-{indice:03d}' if metodo == 'transferencia' else ''
                pago = PagoHistorial.objects.create(
                    Deportista=deportista,
                    monto=tarifa,
                    mes_correspondiente=mes,
                    metodo_pago=metodo,
                    usuario=admin,
                    notas='Pago mensual registrado en secretaría',
                    numero_comprobante=comprobante,
                )
                dia = min(3 + (indice + posicion) % 6, hoy.day) if mes == hoy_mes else 3 + (indice + posicion) % 6
                PagoHistorial.objects.filter(pk=pago.pk).update(
                    fecha_pago=_fecha_no_futura(mes.replace(day=dia), 9, 15, ahora)
                )
                total += 1

            validos = list(
                PagoHistorial.objects.filter(Deportista=deportista, anulado=False)
                .order_by('mes_correspondiente')
            )
            pagados_set = {p.mes_correspondiente for p in validos}
            ultimo = validos[-1] if validos else None
            Deportista.objects.filter(pk=deportista.pk).update(
                estado_pago=hoy_mes in pagados_set,
                ultimo_pago_fecha=ultimo.fecha_pago if ultimo else None,
                ultimo_pago_monto=ultimo.monto if ultimo else None,
            )

            if len(pagados) >= 2:
                anulables.append((deportista, pagados[0]))

        for indice, (deportista, mes) in enumerate(anulables[:2], start=1):
            dia = 3 + indice
            pago = PagoHistorial.objects.create(
                Deportista=deportista,
                monto=tarifa,
                mes_correspondiente=mes,
                metodo_pago=PagoHistorial.MetodoPago.EFECTIVO,
                usuario=admin,
                notas='Registro duplicado corregido por secretaría',
                numero_comprobante=f'ANU-{indice:03d}',
                anulado=True,
                motivo_anulacion='Comprobante duplicado',
                anulado_por=admin,
                fecha_anulacion=min(
                    _fecha_no_futura(mes.replace(day=dia), 11, 0, ahora) + datetime.timedelta(days=1),
                    ahora,
                ),
            )
            PagoHistorial.objects.filter(pk=pago.pk).update(
                fecha_pago=_fecha_no_futura(mes.replace(day=dia), 11, 0, ahora)
            )
            total += 1

        self.stdout.write(f'Pagos creados: {total}')

    def _crear_profesores(self):
        password = os.environ.get('SEED_PROFESOR_PASSWORD')
        if not password:
            raise CommandError(
                'Debes definir SEED_PROFESOR_PASSWORD antes de ejecutar el seed.'
            )
        datos = [
            ('profesor1', 'Andrea', 'Cedeño', 'profesor1@aqua.com'),
            ('profesor2', 'Marco', 'Zambrano', 'profesor2@aqua.com'),
        ]
        profesores = []
        for indice, (username, nombre, apellido, email) in enumerate(datos, start=1):
            profesor = Usuario(
                username=username,
                email=email,
                first_name=nombre,
                last_name=apellido,
                rol=Usuario.Rol.PROFESOR,
                fecha_ingreso=timezone.localdate() - datetime.timedelta(days=400 * indice),
            )
            profesor.set_password(password)
            profesor.save()
            profesores.append(profesor)
        self.stdout.write(f'Profesores creados: {len(profesores)}')
        return profesores

    def _crear_asistencias(self, horarios, registradores, hoy):
        campos_dia = ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo']
        deportistas = list(self.deportistas.values())
        asignados = {
            clave: [d for d in deportistas if d.activo and horario in d.horarios.all()]
            for clave, horario in horarios.items()
        }
        creados = 0

        for dias_atras in range(41, -1, -1):
            fecha = hoy - datetime.timedelta(days=dias_atras)
            activos = [
                (clave, horario)
                for clave, horario in horarios.items()
                if getattr(horario, campos_dia[fecha.weekday()])
            ]
            if not activos:
                continue

            for clave, horario in activos:
                for deportista in asignados[clave]:
                    semilla = (deportista.id * 31 + fecha.toordinal() * 17) % 100
                    presente = semilla < 86
                    if presente:
                        observacion = '' if semilla % 4 else 'Buen trabajo técnico en la sesión'
                    elif semilla % 2:
                        observacion = 'Faltó sin justificar'
                    else:
                        observacion = 'Justificada: cita médica'
                    Asistencia.objects.create(
                        deportista=deportista,
                        fecha=fecha,
                        horario=horario,
                        presente=presente,
                        observaciones=observacion,
                        registrado_por=registradores[(deportista.id + fecha.toordinal()) % len(registradores)],
                    )
                    creados += 1

            ocupados = set(
                Asistencia.objects.filter(fecha=fecha).values_list('deportista_id', flat=True)
            )
            candidatos = [d for d in deportistas if d.activo and d.id not in ocupados]
            if candidatos and fecha.weekday() in (0, 2, 4):
                clave, horario = activos[0]
                for deportista in candidatos[:2]:
                    Asistencia.objects.create(
                        deportista=deportista,
                        fecha=fecha,
                        horario=horario,
                        presente=True,
                        observaciones='Clase de recuperación',
                        registrado_por=registradores[deportista.id % len(registradores)],
                    )
                    creados += 1

        self.stdout.write(f'Asistencias creadas: {creados}')

    def _crear_tiempos(self, admin):
        estilos = ['libre', 'espalda', 'pecho', 'mariposa']
        distancias = [25, 50, 100]
        creados = 0
        for indice, deportista in enumerate(self.deportistas.values()):
            if indice >= 30 and deportista.es_novato:
                continue
            for posicion in range(2):
                estilo = estilos[(indice + posicion) % len(estilos)]
                distancia = distancias[(indice + posicion) % len(distancias)]
                tiempo = _tiempo_estimado(distancia, estilo, deportista.get_edad(), indice + posicion)
                registro = Tiempo.objects.create(
                    Deportista=deportista,
                    estilo=estilo,
                    distancia=distancia,
                    tiempo_segundos=tiempo,
                    usuario=admin,
                )
                Tiempo.objects.filter(pk=registro.pk).update(
                    fecha_registro=timezone.localtime()
                    - datetime.timedelta(days=10 + (indice * 5 + posicion * 13) % 120)
                )
                creados += 1
        self.stdout.write(f'Tiempos creados: {creados}')

    def _crear_competencias(self, clubes, admin, hoy):
        finalizada = Competencia.objects.create(
            nombre='Copa Interclubes Manabí 2026',
            descripcion='Competencia local con participación de clubes de la provincia.',
            tipo=Competencia.Tipo.LOCAL,
            fecha_inicio=hoy - datetime.timedelta(days=30),
            fecha_fin=hoy - datetime.timedelta(days=28),
            fecha_limite_inscripcion=hoy - datetime.timedelta(days=35),
            lugar='Piscina Olímpica de Manta',
            piscina='50m',
            estado=Competencia.Estado.FINALIZADA,
            club_organizador=clubes['delfines'],
            creado_por=admin,
        )
        en_curso = Competencia.objects.create(
            nombre='Torneo Nacional Juvenil 2026',
            descripcion='Torneo nacional con nadadores clasificados por provincia.',
            tipo=Competencia.Tipo.NACIONAL,
            fecha_inicio=hoy,
            fecha_fin=hoy + datetime.timedelta(days=2),
            fecha_limite_inscripcion=hoy - datetime.timedelta(days=10),
            lugar='Centro Acuático de Quito',
            piscina='50m',
            estado=Competencia.Estado.EN_CURSO,
            club_organizador=clubes['liga'],
            creado_por=admin,
        )
        proxima = Competencia.objects.create(
            nombre='Campeonato Regional Pacífico 2026',
            descripcion='Campeonato regional con sedes de Manabí y Guayas.',
            tipo=Competencia.Tipo.REGIONAL,
            fecha_inicio=hoy + datetime.timedelta(days=25),
            fecha_fin=hoy + datetime.timedelta(days=27),
            fecha_limite_inscripcion=hoy + datetime.timedelta(days=10),
            lugar='Piscina de la Liga Cantonal',
            piscina='25m',
            estado=Competencia.Estado.PROXIMA,
            club_organizador=clubes['mantarrayas'],
            creado_por=admin,
        )

        eventos_final = [
            ('50m libre', 'libre', 50, ['Isabela Torres Villacís', 'Carla Mendoza', 'Damián Ponce', 'Elena Anchundia']),
            ('100m libre', 'libre', 100, ['Juan Pablo Macías', 'Kevin Loor', 'Sofía Delgado', 'Daniel Orellana']),
            ('50m espalda', 'espalda', 50, ['Gabriela Cevallos', 'Mateo Paz Mendoza', 'Zoe Cedeño', 'Luis Torres Villacís']),
            ('50m pecho', 'pecho', 50, ['Damián Ponce', 'Elena Anchundia', 'Isabela Torres Villacís', 'Carla Mendoza']),
            ('50m mariposa', 'mariposa', 50, ['Kevin Loor', 'Sofía Delgado', 'Gabriela Cevallos', 'Juan Pablo Macías']),
        ]
        for indice_evento, (prueba, estilo, distancia, nombres) in enumerate(eventos_final):
            for posicion, nombre in enumerate(nombres, start=1):
                deportista = self.deportistas[nombre]
                if indice_evento == 0 and posicion == 4:
                    ParticipacionCompetencia.objects.create(
                        competencia=finalizada,
                        deportista=deportista,
                        prueba=prueba,
                        estilo=estilo,
                        distancia=distancia,
                        eliminatoria=ParticipacionCompetencia.Eliminatoria.PRELIMINAR,
                        completado=False,
                        descalificado=True,
                        motivo_descalificacion='Salida anticipada',
                        registrado_por=admin,
                    )
                    continue
                tiempo = _tiempo_estimado(distancia, estilo, deportista.get_edad(), indice_evento * 7 + posicion)
                ParticipacionCompetencia.objects.create(
                    competencia=finalizada,
                    deportista=deportista,
                    prueba=prueba,
                    estilo=estilo,
                    distancia=distancia,
                    tiempo_segundos=tiempo,
                    posicion=posicion,
                    eliminatoria=ParticipacionCompetencia.Eliminatoria.PRELIMINAR,
                    completado=True,
                    registrado_por=admin,
                )
                ParticipacionCompetencia.objects.create(
                    competencia=finalizada,
                    deportista=deportista,
                    prueba=prueba,
                    estilo=estilo,
                    distancia=distancia,
                    tiempo_segundos=round(tiempo * 0.985, 2),
                    posicion=posicion,
                    eliminatoria=ParticipacionCompetencia.Eliminatoria.FINAL,
                    completado=True,
                    registrado_por=admin,
                )

        eventos_curso = [
            ('100m libre', 'libre', 100, ['Isabela Torres Villacís', 'Juan Pablo Macías', 'Sofía Delgado', 'Mateo Paz Mendoza']),
            ('50m mariposa', 'mariposa', 50, ['Gabriela Cevallos', 'Kevin Loor', 'Carla Mendoza', 'Daniel Orellana']),
        ]
        for indice_evento, (prueba, estilo, distancia, nombres) in enumerate(eventos_curso):
            for posicion, nombre in enumerate(nombres, start=1):
                deportista = self.deportistas[nombre]
                completado = posicion <= 3
                tiempo = (
                    _tiempo_estimado(distancia, estilo, deportista.get_edad(), 40 + indice_evento * 5 + posicion)
                    if completado
                    else None
                )
                ParticipacionCompetencia.objects.create(
                    competencia=en_curso,
                    deportista=deportista,
                    prueba=prueba,
                    estilo=estilo,
                    distancia=distancia,
                    tiempo_segundos=tiempo,
                    posicion=posicion if completado else None,
                    eliminatoria=ParticipacionCompetencia.Eliminatoria.PRELIMINAR,
                    completado=completado,
                    registrado_por=admin,
                )

        eventos_proximos = [
            ('50m libre', 'libre', 50, ['Zoe Cedeño', 'Andrea Villamar', 'Queren Loor', 'Oliva Mendoza']),
            ('100m espalda', 'espalda', 100, ['Génesis Bravo', 'Hugo Cedeño', 'Karina Loor', 'Jorge Palacios']),
            ('50m pecho', 'pecho', 50, ['María Fernanda Cedeño', 'Rodrigo Cedeño', 'Thiago Mendoza', 'Aarón Moreira']),
        ]
        for prueba, estilo, distancia, nombres in eventos_proximos:
            for nombre in nombres:
                ParticipacionCompetencia.objects.create(
                    competencia=proxima,
                    deportista=self.deportistas[nombre],
                    prueba=prueba,
                    estilo=estilo,
                    distancia=distancia,
                    eliminatoria=ParticipacionCompetencia.Eliminatoria.PRELIMINAR,
                    completado=False,
                    registrado_por=admin,
                )

        self.stdout.write(
            f'Competencias creadas: 3 (participaciones: {ParticipacionCompetencia.objects.count()})'
        )

    def _resumen(self, eliminados, admin, profesores, config):
        self.stdout.write(self.style.SUCCESS('\nDatos de negocio eliminados:'))
        for nombre, cantidad in eliminados.items():
            self.stdout.write(f'  {nombre}: {cantidad}')

        self.stdout.write(self.style.SUCCESS('\nDataset recargado:'))
        resumen = [
            ('Clubes', Club.objects.count()),
            ('Horarios', Horario.objects.count()),
            ('Personas', Persona.objects.count()),
            ('Deportistas', Deportista.objects.count()),
            ('Socios', Socio.objects.count()),
            ('Pertenencias socio-club', PertenenciaSocioClub.objects.count()),
            ('Vínculos socio-deportista', SocioDeportista.objects.count()),
            ('Representantes', Representante.objects.count()),
            ('Pagos', PagoHistorial.objects.count()),
            ('Asistencias', Asistencia.objects.count()),
            ('Competencias', Competencia.objects.count()),
            ('Participaciones', ParticipacionCompetencia.objects.count()),
            ('Tiempos', Tiempo.objects.count()),
            ('Categorías', Categoria.objects.count()),
            ('Usuarios', Usuario.objects.count()),
        ]
        for nombre, cantidad in resumen:
            self.stdout.write(f'  {nombre}: {cantidad}')

        self.stdout.write(self.style.SUCCESS('\nAcceso:'))
        self.stdout.write(f'  Admin: {admin.email} (usuario: {admin.username})')
        self.stdout.write(f'  Profesores: {", ".join(p.username for p in profesores)}')
        self.stdout.write(f'  Mensualidad: ${config.monto_mensual} | Día límite: {config.dia_limite_pagos}')
        self.stdout.write(
            '  Contraseñas: ADMIN_PASSWORD para el admin y SEED_PROFESOR_PASSWORD para los profesores.'
        )
        self.stdout.write(
            self.style.WARNING(
                '\nSeed solo para desarrollo. Vuelve a ejecutarlo para borrar y recargar todo.'
            )
        )
