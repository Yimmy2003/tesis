from django.conf import settings
from django.db import models
from django.contrib.auth.models import AbstractUser
from django.core.validators import MinValueValidator, MaxValueValidator
from django.utils import timezone
from datetime import timedelta
import uuid


class Persona(models.Model):
    class TipoIdentificacion(models.TextChoices):
        CEDULA = 'CEDULA', 'Cédula Ecuatoriana'
        PASAPORTE = 'PASAPORTE', 'Pasaporte Extranjero'

    cedula = models.CharField(max_length=30, unique=True, null=True, blank=True)
    tipo_identificacion = models.CharField(
        max_length=20,
        choices=TipoIdentificacion.choices,
        default=TipoIdentificacion.CEDULA
    )
    numero_identificacion = models.CharField(max_length=30, unique=True, null=True, blank=True)
    nombre = models.CharField(max_length=100)
    apellido = models.CharField(max_length=100)
    fecha_nacimiento = models.DateField()
    email = models.EmailField(blank=True, default='')
    telefono = models.CharField(max_length=30, blank=True, default='')
    direccion = models.TextField(blank=True, default='')
    fecha_creacion = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = 'Persona'
        verbose_name_plural = 'Personas'
        ordering = ['apellido', 'nombre']

    def __str__(self):
        return f"{self.nombre} {self.apellido}"


class Usuario(AbstractUser):
    class Rol(models.TextChoices):
        ADMIN = 'admin', 'Administrador'
        PROFESOR = 'profesor', 'Profesor'

    class Sexo(models.TextChoices):
        HOMBRE = 'HOMBRE', 'Hombre'
        MUJER = 'MUJER', 'Mujer'
        OTRO = 'OTRO', 'Otro'

    class Genero(models.TextChoices):
        MASCULINO = 'MASCULINO', 'Masculino'
        FEMENINO = 'FEMENINO', 'Femenino'
        NO_BINARIO = 'NO_BINARIO', 'No Binario'
        OTRO = 'OTRO', 'Otro'

    email = models.EmailField(unique=True)
    rol = models.CharField(max_length=20, choices=Rol.choices, default=Rol.PROFESOR)
    fecha_ingreso = models.DateField(null=True, blank=True)
    fecha_alta = models.DateField(default=timezone.now)
    fecha_baja = models.DateField(null=True, blank=True)
    sexo = models.CharField(max_length=20, choices=Sexo.choices, blank=True, default='')
    genero = models.CharField(max_length=20, choices=Genero.choices, blank=True, default='')
    fecha_nacimiento = models.DateField(null=True, blank=True)
    foto = models.ImageField(upload_to='usuarios/fotos/', blank=True, null=True)
    experiencia = models.TextField(blank=True, default='')
    perfil = models.TextField(blank=True, default='')
    tipo_identificacion = models.CharField(
        max_length=20,
        choices=Persona.TipoIdentificacion.choices,
        blank=True,
        default=''
    )
    numero_identificacion = models.CharField(max_length=30, unique=True, null=True, blank=True)

    class Meta:
        verbose_name = 'Usuario'
        verbose_name_plural = 'Usuarios'

    def get_edad(self):
        if self.fecha_nacimiento:
            today = timezone.localdate()
            fn = self.fecha_nacimiento
            return today.year - fn.year - ((today.month, today.day) < (fn.month, fn.day))
        return None


class Club(models.Model):
    nombre = models.CharField(max_length=150, unique=True)
    logo = models.ImageField(upload_to='clubes/logos/', blank=True, null=True)
    descripcion = models.TextField(blank=True, default='')
    direccion = models.CharField(max_length=255, blank=True, default='')
    telefono = models.CharField(max_length=30, blank=True, default='')
    email = models.EmailField(blank=True, default='')
    activo = models.BooleanField(default=True)
    es_liga_cantonal = models.BooleanField(default=False)
    fecha_creacion = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['nombre']
        verbose_name = 'Club'
        verbose_name_plural = 'Clubes'

    def __str__(self):
        return self.nombre


class Deportista(models.Model):
    class TipoSangre(models.TextChoices):
        A_POS = 'A+', 'A+'
        A_NEG = 'A-', 'A-'
        B_POS = 'B+', 'B+'
        B_NEG = 'B-', 'B-'
        AB_POS = 'AB+', 'AB+'
        AB_NEG = 'AB-', 'AB-'
        O_POS = 'O+', 'O+'
        O_NEG = 'O-', 'O-'

    class ModalidadPago(models.TextChoices):
        MENSUAL = 'MENSUAL', 'Mensual'
        SEMANAL = 'SEMANAL', 'Semanal'
        POR_SESION = 'POR_SESION', 'Por sesión'
        DIARIO = 'DIARIO', 'Diario'

    persona = models.OneToOneField(Persona, on_delete=models.PROTECT, related_name='deportista')
    fecha_inicio_entrenamiento = models.DateTimeField(default=timezone.now)
    fecha_entrada_novato = models.DateTimeField(null=True, blank=True)
    es_novato = models.BooleanField(default=True)
    estado_pago = models.BooleanField(default=False)
    ultimo_pago_fecha = models.DateTimeField(null=True, blank=True)
    ultimo_pago_monto = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    modalidad_pago = models.CharField(max_length=20, choices=ModalidadPago.choices, default=ModalidadPago.MENSUAL)
    monto_personalizado = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    activo = models.BooleanField(default=True)
    tipo_sangre = models.CharField(max_length=5, choices=TipoSangre.choices, blank=True, default='')
    foto = models.ImageField(upload_to='deportistas/fotos/', blank=True, null=True)
    observaciones_medicas = models.TextField(blank=True, default='')
    club = models.ForeignKey(Club, on_delete=models.SET_NULL, null=True, blank=True, related_name='deportistas')
    horarios = models.ManyToManyField('Horario', blank=True, related_name='deportistas')
    fecha_alta = models.DateField(null=True, blank=True)
    fecha_baja = models.DateField(null=True, blank=True)

    def get_edad(self):
        today = timezone.localdate()
        fn = self.persona.fecha_nacimiento
        return today.year - fn.year - ((today.month, today.day) < (fn.month, fn.day))

    def get_categoria(self):
        edad = self.get_edad()
        if edad < 6:
            return 'menor'
        elif edad == 6:
            return '6'
        elif edad == 7:
            return '7'
        elif edad == 8:
            return '8'
        elif edad == 9:
            return '9'
        elif edad == 10:
            return '10'
        elif edad == 11:
            return '11'
        elif edad == 12:
            return '12'
        elif 13 <= edad <= 14:
            return '13-14'
        elif 15 <= edad <= 17:
            return '15-17'
        elif 18 <= edad <= 24:
            return '18-24'
        else:
            return '25+'

    def __str__(self):
        return f"{self.persona.nombre} {self.persona.apellido}"

    def get_tarifa_monto(self):
        config = Tarifa.get_instance()
        if self.monto_personalizado is not None:
            return self.monto_personalizado
        if not config:
            return 0
        modalidad = getattr(self, 'modalidad_pago', None) or 'MENSUAL'
        if modalidad == 'SEMANAL':
            return config.monto_semanal or config.monto_mensual
        if modalidad in ('POR_SESION', 'DIARIO'):
            return config.monto_sesion or config.monto_mensual
        return config.monto_mensual

    def pago_al_dia(self):
        if not self.es_novato:
            return True
        modalidad = getattr(self, 'modalidad_pago', None) or 'MENSUAL'
        if modalidad != 'MENSUAL':
            # Para modalidades no mensuales: al día si no hay periodos/sesiones pendientes calculables.
            return self.periodos_adeudados_count() == 0
        mes_actual = timezone.localdate().replace(day=1)
        return mes_actual in self.meses_pagados()

    def meses_pagados(self):
        return set(
            self.pagos.filter(anulado=False, mes_correspondiente__isnull=False).values_list('mes_correspondiente', flat=True)
        )

    def _fecha_ref_pago(self):
        fecha_ref = self.fecha_entrada_novato or self.fecha_inicio_entrenamiento
        if hasattr(fecha_ref, 'date'):
            fecha_ref = timezone.localtime(fecha_ref).date()
        return fecha_ref

    def meses_adeudados(self):
        if not self.es_novato:
            return []
        modalidad = getattr(self, 'modalidad_pago', None) or 'MENSUAL'
        if modalidad != 'MENSUAL':
            # Compat: para no-mensual devolvemos lista vacía; usar periodos_adeudados().
            return []
        inicio = self._fecha_ref_pago().replace(day=1)
        hoy = timezone.localdate().replace(day=1)
        meses_esperados = []
        actual = inicio
        while actual <= hoy:
            meses_esperados.append(actual)
            if actual.month == 12:
                actual = actual.replace(year=actual.year + 1, month=1)
            else:
                actual = actual.replace(month=actual.month + 1)
        pagados = self.meses_pagados()
        return [m for m in meses_esperados if m not in pagados]

    def meses_adeudados_count(self):
        return len(self.meses_adeudados())

    def periodos_adeudados(self):
        """Lista de periodos/sesiones adeudados según modalidad.
        Devuelve items dict: {tipo, inicio, fin, label, asistencia_id?}.
        Mensual: deriva de meses_adeudados() para compatibilidad.
        Semanal: semanas ISO desde fecha ref hasta la semana actual.
        Por sesión/Diario: asistencias presentes sin pago vinculado.
        """
        if not self.es_novato:
            return []
        modalidad = getattr(self, 'modalidad_pago', None) or 'MENSUAL'
        hoy = timezone.localdate()
        if modalidad == 'MENSUAL':
            return [
                {'tipo': 'MES', 'inicio': m, 'fin': m, 'label': m.strftime('%Y-%m'), 'mes_correspondiente': m}
                for m in self.meses_adeudados()
            ]
        if modalidad == 'SEMANAL':
            inicio = self._fecha_ref_pago()
            # lunes de la semana de inicio
            inicio_sem = inicio - timedelta(days=inicio.weekday())
            fin_sem_actual = hoy - timedelta(days=hoy.weekday())
            pagadas = set(
                (p.periodo_inicio)
                for p in self.pagos.filter(anulado=False, tipo_cobertura='SEMANA', periodo_inicio__isnull=False)
            )
            # compat: pagos mensuales viejos no cuentan como semanas
            res = []
            cur = inicio_sem
            # limitar a 104 semanas para evitar loops absurdos
            guard = 0
            while cur <= fin_sem_actual and guard < 200:
                if cur not in pagadas:
                    fin = cur + timedelta(days=6)
                    res.append({'tipo': 'SEMANA', 'inicio': cur, 'fin': fin, 'label': f"{cur.isoformat()} al {fin.isoformat()}"})
                cur = cur + timedelta(days=7)
                guard += 1
            return res
        # POR_SESION / DIARIO: cobrar asistencias marcadas presente no cubiertas
        asistencias_pagadas = set(
            self.pagos.filter(anulado=False, asistencia__isnull=False).values_list('asistencia_id', flat=True)
        )
        qs = self.asistencias.filter(presente=True).order_by('fecha')
        res = []
        for a in qs:
            if a.id in asistencias_pagadas:
                continue
            res.append({'tipo': 'SESION', 'inicio': a.fecha, 'fin': a.fecha, 'label': a.fecha.isoformat(), 'asistencia_id': a.id})
        return res

    def periodos_adeudados_count(self):
        modalidad = getattr(self, 'modalidad_pago', None) or 'MENSUAL'
        if modalidad == 'MENSUAL':
            return len(self.meses_adeudados())
        return len(self.periodos_adeudados())


class Representante(models.Model):
    class TipoRepresentante(models.TextChoices):
        LEGAL = 'legal', 'Representante Legal'
        EMERGENCIA = 'emergencia', 'Contacto de Emergencia'

    deportista = models.ForeignKey(Deportista, on_delete=models.CASCADE, related_name='representantes')
    tipo = models.CharField(max_length=20, choices=TipoRepresentante.choices)
    nombre = models.CharField(max_length=100)
    apellido = models.CharField(max_length=100)
    telefono = models.CharField(max_length=30)
    email = models.EmailField(blank=True, default='')
    relacion = models.CharField(max_length=100)
    es_principal = models.BooleanField(default=True)

    class Meta:
        ordering = ['es_principal']
        verbose_name = 'Representante'
        verbose_name_plural = 'Representantes'

    def __str__(self):
        return f"{self.nombre} {self.apellido} ({self.get_tipo_display()})"


class Tiempo(models.Model):
    class Estilo(models.TextChoices):
        LIBRE = 'libre', 'Crol (Libre)'
        ESPALDA = 'espalda', 'Espalda'
        MARIPOSA = 'mariposa', 'Mariposa'
        PECHO = 'pecho', 'Pecho'

    Deportista = models.ForeignKey(Deportista, on_delete=models.CASCADE, related_name='tiempos')
    estilo = models.CharField(max_length=20, choices=Estilo.choices)
    distancia = models.IntegerField(null=True, blank=True)
    tiempo_segundos = models.FloatField()
    fecha_registro = models.DateTimeField(auto_now_add=True)
    usuario = models.ForeignKey(Usuario, on_delete=models.SET_NULL, null=True)

    class Meta:
        get_latest_by = 'fecha_registro'

    def __str__(self):
        return f"{self.Deportista} - {self.estilo}: {self.tiempo_segundos}s"


class Tarifa(models.Model):
    class TipoCuenta(models.TextChoices):
        AHORROS = 'AHORROS', 'Ahorros'
        CORRIENTE = 'CORRIENTE', 'Corriente'

    monto_mensual = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    monto_semanal = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    monto_sesion = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    dia_limite_pagos = models.PositiveSmallIntegerField(default=10, validators=[MinValueValidator(1), MaxValueValidator(28)])
    institucion_bancaria = models.CharField(max_length=150, blank=True, default='')
    tipo_cuenta = models.CharField(max_length=20, choices=TipoCuenta.choices, blank=True, default='')
    datos_cuenta = models.JSONField(default=dict, blank=True)
    activa = models.BooleanField(default=True)
    singleton = models.BooleanField(default=True, editable=False)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=['singleton'],
                name='tarifa_singleton_unico'
            ),
            models.CheckConstraint(
                condition=models.Q(singleton=True),
                name='tarifa_singleton'
            )
        ]
        verbose_name = 'Tarifa'
        verbose_name_plural = 'Tarifas'

    def __str__(self):
        return f"Tarifa: ${self.monto_mensual} (día límite: {self.dia_limite_pagos})"

    @classmethod
    def get_instance(cls):
        obj, _ = cls.objects.get_or_create(singleton=True)
        return obj


class Categoria(models.Model):
    nombre = models.CharField(max_length=20, unique=True)
    edad_min = models.IntegerField()
    edad_max = models.IntegerField(null=True, blank=True)
    descripcion = models.CharField(max_length=100, blank=True)

    class Meta:
        ordering = ['edad_min']

    def __str__(self):
        return self.nombre


class PagoHistorial(models.Model):
    class MetodoPago(models.TextChoices):
        EFECTIVO = 'efectivo', 'Efectivo'
        TRANSFERENCIA = 'transferencia', 'Transferencia'

    class TipoCobertura(models.TextChoices):
        MES = 'MES', 'Mes'
        SEMANA = 'SEMANA', 'Semana'
        SESION = 'SESION', 'Sesión'

    Deportista = models.ForeignKey(Deportista, on_delete=models.PROTECT, related_name='pagos')
    monto = models.DecimalField(max_digits=10, decimal_places=2)
    fecha_pago = models.DateTimeField(auto_now_add=True)
    mes_correspondiente = models.DateField(
        help_text="Mes que cubre este pago. Día siempre es 1.",
        null=True, blank=True,
    )
    tipo_cobertura = models.CharField(max_length=20, choices=TipoCobertura.choices, default=TipoCobertura.MES)
    periodo_inicio = models.DateField(null=True, blank=True, help_text="Inicio del periodo cubierto (semana/sesión/mes)")
    periodo_fin = models.DateField(null=True, blank=True, help_text="Fin del periodo cubierto")
    asistencia = models.ForeignKey('Asistencia', on_delete=models.SET_NULL, null=True, blank=True, related_name='pagos', help_text="Sesión cubierta (para modalidad por sesión)")
    metodo_pago = models.CharField(max_length=20, choices=MetodoPago.choices, default=MetodoPago.EFECTIVO)
    usuario = models.ForeignKey(Usuario, on_delete=models.SET_NULL, null=True)
    notas = models.TextField(blank=True)
    numero_comprobante = models.CharField(max_length=100, blank=True)
    comprobante_imagen = models.ImageField(upload_to='comprobantes/', blank=True, null=True)
    anulado = models.BooleanField(default=False)
    motivo_anulacion = models.TextField(blank=True, default='')
    anulado_por = models.ForeignKey(
        Usuario, on_delete=models.SET_NULL, null=True, blank=True,
        related_name='pagos_anulados'
    )
    fecha_anulacion = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ['-fecha_pago']
        constraints = [
            models.UniqueConstraint(
                fields=['Deportista', 'mes_correspondiente'],
                condition=models.Q(anulado=False, tipo_cobertura='MES', mes_correspondiente__isnull=False),
                name='uniq_pago_mes_activo_por_deportista',
            ),
            models.UniqueConstraint(
                fields=['Deportista', 'periodo_inicio'],
                condition=models.Q(anulado=False, tipo_cobertura='SEMANA', periodo_inicio__isnull=False),
                name='uniq_pago_semana_activo_por_deportista',
            ),
            models.UniqueConstraint(
                fields=['Deportista', 'asistencia'],
                condition=models.Q(anulado=False, asistencia__isnull=False),
                name='uniq_pago_sesion_activo_por_deportista',
            ),
        ]

    def __str__(self):
        return f"{self.Deportista} - ${self.monto} ({self.fecha_pago.strftime('%Y-%m-%d')})"


class Horario(models.Model):
    DIA_FIELDS = ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo']
    DIA_LABELS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo']
    DIA_ABREV = ['L', 'M', 'X', 'J', 'V', 'S', 'D']

    hora = models.TimeField()
    etiqueta = models.CharField(max_length=60, blank=True, default='')
    activo = models.BooleanField(default=True)
    lunes = models.BooleanField(default=True)
    martes = models.BooleanField(default=True)
    miercoles = models.BooleanField(default=True)
    jueves = models.BooleanField(default=True)
    viernes = models.BooleanField(default=True)
    sabado = models.BooleanField(default=False)
    domingo = models.BooleanField(default=False)
    creado_en = models.DateTimeField(auto_now_add=True)
    actualizado_en = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['hora', 'etiqueta']
        verbose_name = 'Horario'
        verbose_name_plural = 'Horarios'

    def __str__(self):
        nombre = f"{self.hora.strftime('%H:%M')}"
        if self.etiqueta:
            nombre += f" — {self.etiqueta}"
        return nombre

    def dias_activos(self):
        return [label for label, campo in zip(self.DIA_LABELS, self.DIA_FIELDS) if getattr(self, campo)]

    def aplica_el_dia(self, fecha):
        return getattr(self, self.DIA_FIELDS[fecha.weekday()])


class Asistencia(models.Model):
    deportista = models.ForeignKey(Deportista, on_delete=models.CASCADE, related_name='asistencias')
    fecha = models.DateField()
    horario = models.ForeignKey(Horario, on_delete=models.PROTECT, related_name='asistencias')
    presente = models.BooleanField(default=False)
    observaciones = models.TextField(blank=True, default='')
    registrado_por = models.ForeignKey(Usuario, on_delete=models.SET_NULL, null=True, blank=True)
    fecha_registro = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-fecha', 'horario__hora', 'deportista__persona__apellido']
        unique_together = ['deportista', 'fecha', 'horario']
        verbose_name = 'Asistencia'
        verbose_name_plural = 'Asistencias'

    def __str__(self):
        estado = 'Presente' if self.presente else 'Ausente'
        return f"{self.deportista} - {self.fecha} {self.horario} ({estado})"


class Socio(models.Model):
    class Estado(models.TextChoices):
        ACTIVO = 'ACTIVO', 'Activo'
        INACTIVO = 'INACTIVO', 'Inactivo'
        SUSPENDIDO = 'SUSPENDIDO', 'Suspendido'
        RETIRADO = 'RETIRADO', 'Retirado'

    persona = models.OneToOneField(Persona, on_delete=models.PROTECT, related_name='socio')
    estado = models.CharField(max_length=15, choices=Estado.choices, default=Estado.ACTIVO)
    motivo_retiro = models.TextField(blank=True, default='')
    fecha_registro = models.DateTimeField(auto_now_add=True)
    registrado_por = models.ForeignKey(Usuario, on_delete=models.SET_NULL, null=True, blank=True)

    class Meta:
        verbose_name = 'Socio'
        verbose_name_plural = 'Socios'
        ordering = ['persona__apellido', 'persona__nombre']

    def __str__(self):
        return f"{self.persona.nombre} {self.persona.apellido}"

    @property
    def edad(self):
        today = timezone.localdate()
        fn = self.persona.fecha_nacimiento
        return today.year - fn.year - (
            (today.month, today.day) < (fn.month, fn.day)
        )

    @property
    def es_mayor_de_edad(self):
        return self.edad >= 18


class PertenenciaSocioClub(models.Model):
    class Estado(models.TextChoices):
        ACTIVO = 'ACTIVO', 'Activo'
        INACTIVO = 'INACTIVO', 'Inactivo'
        SUSPENDIDO = 'SUSPENDIDO', 'Suspendido'
        RETIRADO = 'RETIRADO', 'Retirado'

    socio = models.ForeignKey(Socio, on_delete=models.CASCADE, related_name='pertenencias')
    club = models.ForeignKey(Club, on_delete=models.CASCADE, related_name='socios_pertenencia')
    estado = models.CharField(max_length=15, choices=Estado.choices, default=Estado.ACTIVO)
    fecha_inicio = models.DateField(auto_now_add=True)
    fecha_fin = models.DateField(null=True, blank=True)

    class Meta:
        verbose_name = 'Pertenencia Socio-Club'
        verbose_name_plural = 'Pertenencias Socio-Club'
        unique_together = ('socio', 'club')

    def __str__(self):
        return f"{self.socio} - {self.club}"


class SocioDeportista(models.Model):
    class TipoResponsabilidad(models.TextChoices):
        PROPIO = 'PROPIO', 'Él mismo es el deportista'
        PADRE = 'PADRE', 'Padre'
        MADRE = 'MADRE', 'Madre'
        ABUELO = 'ABUELO', 'Abuelo/a'
        TUTOR = 'TUTOR', 'Tutor Legal'
        OTRO = 'OTRO', 'Otro Representante Autorizado'

    socio = models.ForeignKey(PertenenciaSocioClub, on_delete=models.CASCADE, related_name='deportistas_asociados')
    deportista = models.ForeignKey(Deportista, on_delete=models.CASCADE, related_name='socios_responsables')
    tipo_responsabilidad = models.CharField(max_length=15, choices=TipoResponsabilidad.choices)
    es_responsable_principal = models.BooleanField(default=False)
    fecha_asociacion = models.DateField(auto_now_add=True)
    activo = models.BooleanField(default=True)

    class Meta:
        verbose_name = 'Socio - Deportista'
        verbose_name_plural = 'Socios - Deportistas'
        unique_together = ('socio', 'deportista')

    def __str__(self):
        return f"{self.socio} -> {self.deportista}"


class Competencia(models.Model):
    class Tipo(models.TextChoices):
        LOCAL = 'LOCAL', 'Local'
        REGIONAL = 'REGIONAL', 'Regional'
        NACIONAL = 'NACIONAL', 'Nacional'
        INTERNACIONAL = 'INTERNACIONAL', 'Internacional'

    class Estado(models.TextChoices):
        PROXIMA = 'PROXIMA', 'Próxima'
        EN_CURSO = 'EN_CURSO', 'En Curso'
        FINALIZADA = 'FINALIZADA', 'Finalizada'
        CANCELADA = 'CANCELADA', 'Cancelada'

    nombre = models.CharField(max_length=200)
    descripcion = models.TextField(blank=True, default='')
    tipo = models.CharField(max_length=20, choices=Tipo.choices)
    fecha_inicio = models.DateField()
    fecha_fin = models.DateField()
    fecha_limite_inscripcion = models.DateField(null=True, blank=True)
    lugar = models.CharField(max_length=200, blank=True, default='')
    piscina = models.CharField(max_length=100, blank=True, default='', help_text='Ej: 25m, 50m')
    estado = models.CharField(max_length=15, choices=Estado.choices, default=Estado.PROXIMA)
    club_organizador = models.ForeignKey(Club, on_delete=models.SET_NULL, null=True, blank=True, related_name='competencias_organizadas')
    creado_por = models.ForeignKey(Usuario, on_delete=models.SET_NULL, null=True, blank=True)
    fecha_creacion = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = 'Competencia'
        verbose_name_plural = 'Competencias'
        ordering = ['-fecha_inicio']

    def __str__(self):
        return self.nombre


class ParticipacionCompetencia(models.Model):
    class Eliminatoria(models.TextChoices):
        PRELIMINAR = 'preliminar', 'Preliminar'
        SEMIFINAL = 'semifinal', 'Semifinal'
        FINAL = 'final', 'Final'

    evento = models.ForeignKey('Evento', on_delete=models.CASCADE, related_name='inscripciones', null=True, blank=True)
    competencia = models.ForeignKey(Competencia, on_delete=models.CASCADE, related_name='participaciones', null=True, blank=True)
    deportista = models.ForeignKey(Deportista, on_delete=models.CASCADE, related_name='participaciones_competencia')
    prueba = models.CharField(max_length=100, help_text='Ej: 100m libre, 200m espalda')
    class EstiloCompetencia(models.TextChoices):
        LIBRE = 'libre', 'Libre'
        ESPALDA = 'espalda', 'Espalda'
        MARIPOSA = 'mariposa', 'Mariposa'
        PECHO = 'pecho', 'Pecho'
        COMBINADO = 'combinado', 'Combinado'

    estilo = models.CharField(max_length=20, choices=EstiloCompetencia.choices)
    distancia = models.PositiveIntegerField(help_text='Distancia en metros')
    tiempo_segundos = models.FloatField(null=True, blank=True)
    posicion = models.PositiveIntegerField(null=True, blank=True)
    eliminatoria = models.CharField(max_length=15, choices=Eliminatoria.choices, default=Eliminatoria.PRELIMINAR)
    completado = models.BooleanField(default=False)
    descalificado = models.BooleanField(default=False)
    motivo_descalificacion = models.TextField(blank=True, default='')
    registrado_por = models.ForeignKey(Usuario, on_delete=models.SET_NULL, null=True, blank=True)
    fecha_registro = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = 'Participación en Competencia'
        verbose_name_plural = 'Participaciones en Competencias'
        ordering = ['evento', 'competencia', 'deportista', 'prueba']
        constraints = [
            models.UniqueConstraint(
                fields=['evento', 'deportista', 'prueba', 'eliminatoria'],
                condition=models.Q(evento__isnull=False),
                name='uniq_participacion_evento_prueba_elim'
            ),
            models.UniqueConstraint(
                fields=['competencia', 'deportista', 'prueba', 'eliminatoria'],
                condition=models.Q(competencia__isnull=False),
                name='uniq_participacion_competencia_prueba_elim'
            ),
        ]

    def __str__(self):
        ref = self.evento or self.competencia
        return f"{self.deportista} - {self.prueba} ({ref})"


class CartaJustificacion(models.Model):
    class Origen(models.TextChoices):
        GENERADA = 'GENERADA', 'Generada por el sistema'
        SUBIDA = 'SUBIDA', 'Subida por el usuario'

    deportista = models.ForeignKey(Deportista, on_delete=models.CASCADE, related_name='cartas')
    evento = models.CharField(max_length=200)
    institucion = models.CharField(max_length=200)
    ciudad = models.CharField(max_length=100)
    fecha_inicio = models.DateField()
    fecha_fin = models.DateField()
    responsable = models.CharField(max_length=200)
    cargo = models.CharField(max_length=100)
    fecha_emision = models.DateField()
    archivo_pdf = models.FileField(upload_to='cartas/')
    origen = models.CharField(max_length=20, choices=Origen.choices, default=Origen.GENERADA)
    fecha_creacion = models.DateTimeField(auto_now_add=True)
    creado_por = models.ForeignKey(Usuario, on_delete=models.SET_NULL, null=True, blank=True)

    class Meta:
        verbose_name = 'Carta de Justificación'
        verbose_name_plural = 'Cartas de Justificación'
        ordering = ['-fecha_creacion']

    def __str__(self):
        return f"Carta para {self.deportista} - {self.evento}"


class Evento(models.Model):
    class Tipo(models.TextChoices):
        COMPETENCIA = 'COMPETENCIA', 'Competencia'
        LOCAL = 'LOCAL', 'Local'
        REGIONAL = 'REGIONAL', 'Regional'
        NACIONAL = 'NACIONAL', 'Nacional'
        INTERNACIONAL = 'INTERNACIONAL', 'Internacional'
        ENTRENAMIENTO = 'ENTRENAMIENTO', 'Entrenamiento Especial'
        CLINICA = 'CLINICA', 'Clínica/Taller'
        OTRO = 'OTRO', 'Otro'

    class Estado(models.TextChoices):
        BORRADOR = 'BORRADOR', 'Borrador'
        PUBLICADO = 'PUBLICADO', 'Publicado'
        EN_CURSO = 'EN_CURSO', 'En Curso'
        FINALIZADO = 'FINALIZADO', 'Finalizado'
        CANCELADO = 'CANCELADO', 'Cancelado'

    nombre = models.CharField(max_length=200)
    descripcion = models.TextField(blank=True, default='')
    tipo = models.CharField(max_length=20, choices=Tipo.choices, default=Tipo.COMPETENCIA)
    fecha_inicio = models.DateField()
    fecha_fin = models.DateField()
    fecha_limite_inscripcion = models.DateField(null=True, blank=True)
    lugar = models.CharField(max_length=200, blank=True, default='')
    piscina = models.CharField(max_length=100, blank=True, default='', help_text='Ej: 25m, 50m')
    estado = models.CharField(max_length=15, choices=Estado.choices, default=Estado.BORRADOR)
    club_organizador = models.ForeignKey(Club, on_delete=models.SET_NULL, null=True, blank=True, related_name='eventos_organizados')
    creado_por = models.ForeignKey(Usuario, on_delete=models.SET_NULL, null=True, blank=True)
    fecha_creacion = models.DateTimeField(auto_now_add=True)
    fecha_actualizacion = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = 'Evento'
        verbose_name_plural = 'Eventos'
        ordering = ['-fecha_inicio']

    def __str__(self):
        return self.nombre


class ParticipacionEvento(models.Model):
    class Estado(models.TextChoices):
        INVITADO = 'INVITADO', 'Invitado'
        CONFIRMADO = 'CONFIRMADO', 'Confirmado'
        RECHAZADO = 'RECHAZADO', 'Rechazado'
        PENDIENTE = 'PENDIENTE', 'Pendiente'

    class CanalContacto(models.TextChoices):
        WHATSAPP = 'WHATSAPP', 'WhatsApp'
        BOTON = 'BOTON', 'Botón en App'
        EMAIL = 'EMAIL', 'Email'
        OTRO = 'OTRO', 'Otro'

    evento = models.ForeignKey(Evento, on_delete=models.CASCADE, related_name='participaciones')
    deportista = models.ForeignKey(Deportista, on_delete=models.CASCADE, related_name='participaciones_evento')
    estado = models.CharField(max_length=20, choices=Estado.choices, default=Estado.INVITADO)
    canal_contacto = models.CharField(max_length=20, choices=CanalContacto.choices, default=CanalContacto.WHATSAPP)
    fecha_invitacion = models.DateTimeField(auto_now_add=True)
    fecha_respuesta = models.DateTimeField(null=True, blank=True)
    token_respuesta = models.UUIDField(default=uuid.uuid4, unique=True, editable=False)
    observaciones = models.TextField(blank=True, default='')

    class Meta:
        verbose_name = 'Participación en Evento'
        verbose_name_plural = 'Participaciones en Eventos'
        ordering = ['evento', 'deportista']
        unique_together = ('evento', 'deportista')

    def __str__(self):
        return f"{self.deportista} - {self.evento} ({self.get_estado_display()})"

    def get_url_respuesta(self, request=None):
        site_url = getattr(settings, 'SITE_URL', '').rstrip('/')
        if site_url:
            base = site_url
        elif request:
            base = request.build_absolute_uri('/').rstrip('/')
        else:
            base = 'http://localhost:5173'
        return f"{base}/eventos/responder/{self.token_respuesta}/"


class GananciaDeportista(models.Model):
    class Estado(models.TextChoices):
        PENDIENTE = 'PENDIENTE', 'Pendiente'
        PAGADO = 'PAGADO', 'Pagado'
        ANULADO = 'ANULADO', 'Anulado'

    class MetodoPago(models.TextChoices):
        EFECTIVO = 'EFECTIVO', 'Efectivo'
        TRANSFERENCIA = 'TRANSFERENCIA', 'Transferencia'
        OTRO = 'OTRO', 'Otro'

    deportista = models.ForeignKey(Deportista, on_delete=models.CASCADE, related_name='ganancias')
    evento = models.ForeignKey(Evento, on_delete=models.CASCADE, related_name='ganancias')
    monto = models.DecimalField(max_digits=10, decimal_places=2)
    fecha_pago = models.DateField(null=True, blank=True)
    metodo_pago = models.CharField(max_length=20, choices=MetodoPago.choices, default=MetodoPago.EFECTIVO)
    estado = models.CharField(max_length=20, choices=Estado.choices, default=Estado.PENDIENTE)
    notas = models.TextField(blank=True, default='')
    comprobante = models.ImageField(upload_to='ganancias/comprobantes/', blank=True, null=True)
    registrado_por = models.ForeignKey(Usuario, on_delete=models.SET_NULL, null=True, blank=True)
    fecha_registro = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = 'Ganancia de Deportista'
        verbose_name_plural = 'Ganancias de Deportistas'
        ordering = ['-fecha_registro']

    def __str__(self):
        return f"{self.deportista} - {self.evento}: ${self.monto} ({self.get_estado_display()})"