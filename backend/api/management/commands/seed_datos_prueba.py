import datetime
from django.core.management.base import BaseCommand
from django.db import transaction
from api.models import (
    Persona, Club, Deportista, Socio, PertenenciaSocioClub,
    SocioDeportista, Representante, Asistencia, Tiempo,
)

MARCADOR = '[PRUEBA]'
CEDULAS_REALES_EXISTENTES = {'139549017', '1350794424'}


class Command(BaseCommand):
    help = 'Genera datos de prueba realistas para pruebas manuales del módulo Socios/Deportistas/Persona'

    def add_arguments(self, parser):
        parser.add_argument(
            '--clean', action='store_true',
            help='Elimina TODOS los registros marcados como [PRUEBA] (respetando foreign keys)',
        )

    def handle(self, *args, **options):
        if options['clean']:
            self._limpiar_datos_prueba()
        else:
            self._crear_datos_prueba()

    # ──────────────────────────── CLEAN ────────────────────────────

    def _limpiar_datos_prueba(self):
        self.stdout.write(self.style.WARNING('\n=== LIMPIANDO DATOS DE PRUEBA ===\n'))

        personas_prueba = Persona.objects.filter(nombre__startswith=MARCADOR)
        persona_ids = list(personas_prueba.values_list('id', flat=True))

        if not persona_ids:
            self.stdout.write(self.style.SUCCESS('No hay datos de prueba que limpiar.'))
            return

        deportistas = Deportista.objects.filter(persona_id__in=persona_ids)
        deportista_ids = list(deportistas.values_list('id', flat=True))

        socios = Socio.objects.filter(persona_id__in=persona_ids)
        socio_ids = list(socios.values_list('id', flat=True))

        pertenencias = PertenenciaSocioClub.objects.filter(socio_id__in=socio_ids)
        pertenencia_ids = list(pertenencias.values_list('id', flat=True))

        with transaction.atomic():
            sd_count = SocioDeportista.objects.filter(
                socio_id__in=pertenencia_ids
            ).delete()[0]

            asis_count = Asistencia.objects.filter(
                deportista_id__in=deportista_ids
            ).delete()[0]

            tiem_count = Tiempo.objects.filter(
                Deportista_id__in=deportista_ids
            ).delete()[0]

            pert_count = pertenencias.delete()[0]

            rep_count = Representante.objects.filter(
                deportista_id__in=deportista_ids
            ).delete()[0]

            socio_count = socios.delete()[0]

            dep_count = deportistas.delete()[0]

            per_count = personas_prueba.delete()[0]

        self.stdout.write(self.style.SUCCESS('\n=== RESUMEN DE LIMPIEZA ==='))
        self.stdout.write(f'  SocioDeportista:  {sd_count}')
        self.stdout.write(f'  Asistencia:       {asis_count}')
        self.stdout.write(f'  Tiempo:           {tiem_count}')
        self.stdout.write(f'  Pertenencia:      {pert_count}')
        self.stdout.write(f'  Representante:    {rep_count}')
        self.stdout.write(f'  Socio:            {socio_count}')
        self.stdout.write(f'  Deportista:       {dep_count}')
        self.stdout.write(f'  Persona:          {per_count}')
        self.stdout.write(self.style.SUCCESS('\nLimpieza completada. No se tocaron datos reales.\n'))

    # ──────────────────────────── SEED ─────────────────────────────

    def _crear_datos_prueba(self):
        self.stdout.write(self.style.WARNING('\n=== CREANDO DATOS DE PRUEBA ===\n'))

        mis_cedulas = {
            '1712345678', '0923456789', '0134567890', '1045678901',
            '1856789012', '0667890123', '0578901234', '1189012345',
            '1290123456', '1301234567', '1712340088', '1312345600',
            '1312345611', '1312345622', '1312345633', '1312345644',
            '1312345655',
        }
        existentes = set(
            Persona.objects.filter(
                cedula__in=list(mis_cedulas)
            ).values_list('cedula', flat=True)
        )
        colision = existentes & mis_cedulas
        if colision:
            self.stdout.write(self.style.ERROR(
                f'COLISIÓN: estas cédulas de prueba ya existen en la BD: {colision}. Abortando.'
            ))
            return

        if Persona.objects.filter(nombre__startswith=MARCADOR).exists():
            self.stdout.write(self.style.WARNING(
                'Ya existen datos de prueba en la BD. Ejecuta --clean primero.'
            ))
            return

        hoy = datetime.date.today()
        usuario_reg = self._get_usuario_registrador()

        with transaction.atomic():
            clubes = self._crear_clubes()
            personas = self._crear_personas(hoy)
            deportistas = self._crear_deportistas(personas, clubes)
            socios_data = self._crear_socios(personas, clubes)
            self._crear_vinculos(socios_data, deportistas, clubes)
            self._crear_representantes(deportistas, personas)
            self._crear_asistencias(deportistas, usuario_reg)
            self._crear_tiempos(deportistas, usuario_reg)

        self._resumen()

    def _get_usuario_registrador(self):
        from api.models import Usuario
        return Usuario.objects.filter(rol='profesor').first()

    # ──────── Clubes ────────

    def _crear_clubes(self):
        datos = [
            ('[PRUEBA] Club Delfines', 'Club de natación para formación de talentos juveniles.'),
            ('[PRUEBA] Club Mantarrayas', 'Club competitivo con énfasis en categorías mayores.'),
        ]
        clubes = {}
        for nombre, desc in datos:
            c, _ = Club.objects.get_or_create(
                nombre=nombre, defaults={'descripcion': desc}
            )
            clubes[nombre] = c
        self.stdout.write(f'  Clubes: {len(clubes)}')
        return clubes

    # ──────── Personas ────────

    def _crear_personas(self, hoy):
        personas = {}

        def _fn(anios):
            return hoy - datetime.timedelta(days=anios * 365 + 7)

        datos = [
            # --- Deportistas menores ---
            ('1712345678', 'Carlos',     'Mendoza',      _fn(5),  'carlos.prueba@test.com',      '0991110001', 'Av. Principal 123'),
            ('0923456789', 'Ana Lucía',  'Paredes',      _fn(6),  'ana.prueba@test.com',         '0991110002', 'Calle Secundaria 456'),
            ('0134567890', 'Luis',       'Torres',       _fn(7),  'luis.prueba@test.com',        '0991110003', 'Av. Libertad 789'),
            ('1045678901', 'María José', 'Castillo',     _fn(8),  'mariaj.prueba@test.com',      '0991110004', 'Calle Norte 321'),
            ('1856789012', 'Sebastián',  'Morales',      _fn(9),  'sebastian.prueba@test.com',   '0991110005', 'Av. Sur 654'),
            ('0667890123', 'Valentina',  'Rojas',        _fn(10), 'valentina.prueba@test.com',   '0991110006', 'Calle Este 987'),
            ('0578901234', 'Diego',      'Fernández',    _fn(11), 'diego.prueba@test.com',       '0991110007', 'Av. Oeste 147'),
            ('1189012345', 'Camila',     'Vásquez',      _fn(12), 'camila.prueba@test.com',      '0991110008', 'Calle Central 258'),
            ('1290123456', 'Andrés',     'Gómez',        _fn(14), 'andres.prueba@test.com',      '0991110009', 'Av. Primero 369'),
            ('1301234567', 'Isabela',    'Romero',       _fn(15), 'isabela.prueba@test.com',     '0991110010', 'Calle Segunda 741'),
            ('1712340088', 'Mateo',      'Suárez',       _fn(17), 'mateo.prueba@test.com',       '0991110011', 'Av. Tercera 852'),
            # --- Deportistas mayores de edad (también Socios) ---
            ('1312345600', 'Sofía',      'Delgado',      _fn(18), 'sofia.prueba@test.com',       '0991110012', 'Calle Cuarta 963'),
            ('1312345611', 'Daniel',     'Orellana',     _fn(24), 'daniel.prueba@test.com',      '0991110013', 'Av. Quinta 159'),
            ('1312345622', 'Gabriela',   'Cevallos',     _fn(31), 'gabriela.prueba@test.com',    '0991110014', 'Calle Sexta 357'),
            # --- Solo Socios (padres/madres/abuelos) ---
            ('1312345633', 'Roberto',    'Paz',          _fn(41), 'roberto.prueba@test.com',     '0991110015', 'Av. Séptima 481'),
            ('1312345644', 'Carmen',     'Villacís',     _fn(38), 'carmen.prueba@test.com',      '0991110016', 'Calle Octava 753'),
            ('1312345655', 'Fernando',   'Jaramillo',    _fn(46), 'fernando.prueba@test.com',    '0991110017', 'Av. Novena 291'),
        ]

        for ced, nom, ape, fnac, email, tel, direc in datos:
            p = Persona.objects.create(
                cedula=ced,
                nombre=f'{MARCADOR} {nom}',
                apellido=f'{MARCADOR} {ape}',
                fecha_nacimiento=fnac,
                email=email,
                telefono=tel,
                direccion=direc,
            )
            key = f'{nom} {ape}'
            personas[key] = p

        self.stdout.write(f'  Personas: {len(personas)}')
        return personas

    # ──────── Deportistas ────────

    def _crear_deportistas(self, personas, clubes):
        club_d = clubes['[PRUEBA] Club Delfines']
        club_m = clubes['[PRUEBA] Club Mantarrayas']

        deportistas = {}
        datos = [
            ('Carlos Mendoza',      club_d, 'O+',  True,  False, 'Sin observaciones'),
            ('Ana Lucía Paredes',   club_d, 'A+',  False, True,  'Alergia al cloro leve'),
            ('Luis Torres',         club_m, 'B+',  False, True,  'Ninguna'),
            ('María José Castillo', club_d, 'A-',  True,  False, 'Asma leve, usar inhalador'),
            ('Sebastián Morales',   club_d, 'O-',  False, True,  'Ninguna'),
            ('Valentina Rojas',     club_m, 'AB+', False, True,  'Natación desde los 5 años'),
            ('Diego Fernández',     club_d, 'B-',  True,  False, 'Primera vez en competencia'),
            ('Camila Vásquez',      club_d, 'A+',  False, True,  'Ninguna'),
            ('Andrés Gómez',        club_m, 'O+',  False, True,  'Preparación regional'),
            ('Isabela Romero',      club_d, 'AB-', True,  False, 'Nadadora estrella, técnica impecable'),
            ('Mateo Suárez',        club_m, 'A-',  False, True,  'Lesión en hombro izquierdo 2024'),
            ('Sofía Delgado',       club_d, 'O+',  False, True,  'Deportista universitaria'),
            ('Daniel Orellana',     club_d, 'B+',  False, True,  'Entrenador auxiliar'),
            ('Gabriela Cevallos',   club_m, 'A+',  False, True,  'Competidora master'),
        ]

        for nombre, club, sangre, novato, pago, obs in datos:
            d = Deportista.objects.create(
                persona=personas[nombre],
                club=club,
                tipo_sangre=sangre,
                es_novato=novato,
                estado_pago=pago,
                observaciones_medicas=obs,
                activo=True,
            )
            deportistas[nombre] = d

        self.stdout.write(f'  Deportistas: {len(deportistas)}')
        return deportistas

    # ──────── Socios ────────

    def _crear_socios(self, personas, clubes):
        club_d = clubes['[PRUEBA] Club Delfines']
        club_m = clubes['[PRUEBA] Club Mantarrayas']

        socios = {}
        datos = [
            ('Sofía Delgado',    Socio.Estado.ACTIVO, club_d),
            ('Daniel Orellana',  Socio.Estado.ACTIVO, club_m),
            ('Gabriela Cevallos', Socio.Estado.ACTIVO, club_d),
            ('Roberto Paz',      Socio.Estado.ACTIVO, club_d),
            ('Carmen Villacís',  Socio.Estado.ACTIVO, club_m),
            ('Fernando Jaramillo', Socio.Estado.ACTIVO, club_d),
        ]

        for nombre, estado, club in datos:
            s = Socio.objects.create(
                persona=personas[nombre],
                estado=estado,
            )
            PertenenciaSocioClub.objects.create(
                socio=s,
                club=club,
                estado=PertenenciaSocioClub.Estado.ACTIVO,
            )
            socios[nombre] = s

        self.stdout.write(f'  Socios: {len(socios)}')
        return socios

    # ──────── Vínculos SocioDeportista ────────

    def _crear_vinculos(self, socios, deportistas, clubes):
        vinculos = [
            # Roberto Paz (padre) → 3 hijos (caso varios hijos)
            ('Roberto Paz', 'Carlos Mendoza',     'PADRE',  True),
            ('Roberto Paz', 'Ana Lucía Paredes',  'PADRE',  False),
            ('Roberto Paz', 'María José Castillo', 'PADRE', False),
            # Carmen Villacís (madre) → 2 hijos
            ('Carmen Villacís', 'Luis Torres',       'MADRE', True),
            ('Carmen Villacís', 'Sebastián Morales',  'MADRE', False),
            # Fernando Jaramillo (abuelo) → 1 nieto
            ('Fernando Jaramillo', 'Diego Fernández', 'ABUELO', True),
            # Sofía Delgado → ella misma
            ('Sofía Delgado', 'Sofía Delgado', 'PROPIO', True),
            # Daniel Orellana → él mismo
            ('Daniel Orellana', 'Daniel Orellana', 'PROPIO', True),
            # Gabriela Cevallos → ella misma
            ('Gabriela Cevallos', 'Gabriela Cevallos', 'PROPIO', True),
        ]

        count = 0
        for socio_nombre, dep_nombre, tipo, principal in vinculos:
            pert = socios[socio_nombre].pertenencias.first()
            SocioDeportista.objects.create(
                socio=pert,
                deportista=deportistas[dep_nombre],
                tipo_responsabilidad=tipo,
                es_responsable_principal=principal,
                activo=True,
            )
            count += 1

        self.stdout.write(f'  SocioDeportistas: {count}')

    # ──────── Representantes ────────

    def _crear_representantes(self, deportistas, personas):
        menores = []
        for nombre, dep in deportistas.items():
            if dep.get_edad() < 18:
                menores.append((nombre, dep))

        representantes_data = [
            ('Carlos Mendoza',      'Roberto',    'Paz',        '0992220001', 'roberto.r@test.com',  'Padre',      True),
            ('Ana Lucía Paredes',   'Roberto',    'Paz',        '0992220001', 'roberto.r@test.com',  'Padre',      True),
            ('Ana Lucía Paredes',   'Carmen',     'Villacís',   '0992220002', 'carmen.r@test.com',   'Madre',      False),
            ('Luis Torres',         'Carmen',     'Villacís',   '0992220002', 'carmen.r@test.com',   'Madre',      True),
            ('María José Castillo', 'Roberto',    'Paz',        '0992220001', 'roberto.r@test.com',  'Padre',      True),
            ('Sebastián Morales',   'Carmen',     'Villacís',   '0992220002', 'carmen.r@test.com',   'Madre',      True),
            ('Diego Fernández',     'Fernando',   'Jaramillo',  '0992220003', 'fernando.r@test.com', 'Abuelo',     True),
            ('Isabela Romero',      'Roberto',    'Paz',        '0992220001', 'roberto.r@test.com',  'Tutor Legal', True),
            ('Mateo Suárez',        'Fernando',   'Jaramillo',  '0992220003', 'fernando.r@test.com', 'Abuelo',     True),
        ]

        count = 0
        for dep_nombre, rep_nom, rep_ape, tel, email, relacion, principal in representantes_data:
            Representante.objects.create(
                deportista=deportistas[dep_nombre],
                tipo=Representante.TipoRepresentante.LEGAL,
                nombre=f'{MARCADOR} {rep_nom}',
                apellido=f'{MARCADOR} {rep_ape}',
                telefono=tel,
                email=email,
                relacion=relacion,
                es_principal=principal,
            )
            count += 1

        self.stdout.write(f'  Representantes: {count}')

    # ──────── Asistencias ────────

    def _crear_asistencias(self, deportistas, usuario):
        desde = datetime.date.today() - datetime.timedelta(days=14)
        asistencias_data = [
            ('Ana Lucía Paredes',   desde + datetime.timedelta(days=1),  'manana', True,  'Participó activamente'),
            ('Ana Lucía Paredes',   desde + datetime.timedelta(days=3),  'manana', True,  ''),
            ('Ana Lucía Paredes',   desde + datetime.timedelta(days=5),  'manana', False, 'Justificada: cita médica'),
            ('Luis Torres',         desde + datetime.timedelta(days=2),  'tarde',  True,  ''),
            ('Luis Torres',         desde + datetime.timedelta(days=4),  'tarde',  True,  'Excelente rendimiento'),
            ('Sebastián Morales',   desde + datetime.timedelta(days=1),  'manana', True,  ''),
            ('Sebastián Morales',   desde + datetime.timedelta(days=3),  'manana', True,  ''),
            ('Sofía Delgado',       desde + datetime.timedelta(days=2),  'tarde',  True,  'Entrenamiento intenso'),
            ('Sofía Delgado',       desde + datetime.timedelta(days=5),  'tarde',  True,  ''),
            ('Daniel Orellana',     desde + datetime.timedelta(days=1),  'manana', True,  'Ayudó a instructores'),
            ('Daniel Orellana',     desde + datetime.timedelta(days=4),  'manana', False, 'Compitió en torneo externo'),
            ('Gabriela Cevallos',   desde + datetime.timedelta(days=3),  'tarde',  True,  ''),
        ]

        count = 0
        for dep_nombre, fecha, sesion, presente, obs in asistencias_data:
            Asistencia.objects.create(
                deportista=deportistas[dep_nombre],
                fecha=fecha,
                sesion=sesion,
                presente=presente,
                observaciones=obs,
                registrado_por=usuario,
            )
            count += 1

        self.stdout.write(f'  Asistencias: {count}')

    # ──────── Tiempos ────────

    def _crear_tiempos(self, deportistas, usuario):
        tiempos_data = [
            ('Ana Lucía Paredes',   'libre',     25, 18.5),
            ('Ana Lucía Paredes',   'espalda',   25, 21.3),
            ('Luis Torres',         'libre',     50, 42.1),
            ('Luis Torres',         'pecho',     25, 19.8),
            ('Sebastián Morales',   'libre',     25, 17.2),
            ('Sebastián Morales',   'mariposa',  25, 20.5),
            ('Sofía Delgado',       'libre',     50, 38.7),
            ('Sofía Delgado',       'espalda',   50, 44.2),
            ('Daniel Orellana',     'libre',     50, 35.1),
            ('Daniel Orellana',     'pecho',     50, 40.6),
            ('Gabriela Cevallos',   'mariposa',  25, 19.1),
            ('Gabriela Cevallos',   'libre',     50, 39.9),
        ]

        count = 0
        for dep_nombre, estilo, dist, tiempo in tiempos_data:
            Tiempo.objects.create(
                Deportista=deportistas[dep_nombre],
                estilo=estilo,
                distancia=dist,
                tiempo_segundos=tiempo,
                usuario=usuario,
            )
            count += 1

        self.stdout.write(f'  Tiempos: {count}')

    # ──────── Resumen ────────

    def _resumen(self):
        personas = Persona.objects.filter(nombre__startswith=MARCADOR)
        self.stdout.write(self.style.SUCCESS('\n=== RESUMEN DE CREACIÓN ==='))
        self.stdout.write(f'  Personas:          {personas.count()}')
        self.stdout.write(f'  Deportistas:       {Deportista.objects.filter(persona__in=personas).count()}')
        self.stdout.write(f'  Socios:            {Socio.objects.filter(persona__in=personas).count()}')
        self.stdout.write(f'  Pertenencias:      {PertenenciaSocioClub.objects.filter(socio__persona__in=personas).count()}')
        self.stdout.write(f'  SocioDeportistas:  {SocioDeportista.objects.filter(deportista__persona__in=personas).count()}')
        self.stdout.write(f'  Representantes:    {Representante.objects.filter(deportista__persona__in=personas).count()}')
        self.stdout.write(f'  Asistencias:       {Asistencia.objects.filter(deportista__persona__in=personas).count()}')
        self.stdout.write(f'  Tiempos:           {Tiempo.objects.filter(Deportista__persona__in=personas).count()}')
        self.stdout.write(self.style.SUCCESS(
            '\nDatos creados. Usa "python manage.py seed_datos_prueba --clean" para eliminar.'
        ))
        self.stdout.write(self.style.WARNING(
            'IMPORTANTE: Recuerda ejecutar --clean después de probar manualmente.\n'
        ))
