from django.db import models
from django.contrib.auth.models import AbstractUser


class Usuario(AbstractUser):
    class Rol(models.TextChoices):
        ADMIN = 'admin', 'Administrador'
        PROFESOR = 'profesor', 'Profesor'

    rol = models.CharField(max_length=20, choices=Rol.choices, default=Rol.PROFESOR)
    fecha_ingreso = models.DateField(null=True, blank=True)

    class Meta:
        verbose_name = 'Usuario'
        verbose_name_plural = 'Usuarios'


class Deportista(models.Model):
    nombre = models.CharField(max_length=100)
    apellido = models.CharField(max_length=100)
    fecha_nacimiento = models.DateField()
    fecha_inicio_entrenamiento = models.DateTimeField(auto_now_add=True)
    fecha_entrada_novato = models.DateTimeField(null=True, blank=True)
    es_novato = models.BooleanField(default=False)
    estado_pago = models.BooleanField(default=False)
    ultimo_pago_fecha = models.DateTimeField(null=True, blank=True)
    ultimo_pago_monto = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    activo = models.BooleanField(default=True)

    def get_edad(self):
        from datetime import date
        today = date.today()
        return today.year - self.fecha_nacimiento.year - ((today.month, today.day) < (self.fecha_nacimiento.month, self.fecha_nacimiento.day))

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
        return f"{self.nombre} {self.apellido}"


class Tiempo(models.Model):
    class Estilo(models.TextChoices):
        LIBRE = 'libre', 'Crol (Libre)'
        ESPALDA = 'espalda', 'Espalda'
        MARIPOSA = 'mariposa', 'Mariposa'
        PECHO = 'pecho', 'Pecho'

    Deportista = models.ForeignKey(Deportista, on_delete=models.CASCADE, related_name='tiempos')
    estilo = models.CharField(max_length=20, choices=Estilo.choices)
    tiempo_segundos = models.FloatField()
    fecha_registro = models.DateTimeField(auto_now_add=True)
    usuario = models.ForeignKey(Usuario, on_delete=models.SET_NULL, null=True)

    class Meta:
        get_latest_by = 'fecha_registro'

    def __str__(self):
        return f"{self.Deportista} - {self.estilo}: {self.tiempo_segundos}s"


class ConfigPago(models.Model):
    monto_mensual = models.DecimalField(max_digits=10, decimal_places=2, default=0)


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

    Deportista = models.ForeignKey(Deportista, on_delete=models.CASCADE, related_name='pagos')
    monto = models.DecimalField(max_digits=10, decimal_places=2)
    fecha_pago = models.DateTimeField(auto_now_add=True)
    metodo_pago = models.CharField(max_length=20, choices=MetodoPago.choices, default=MetodoPago.EFECTIVO)
    usuario = models.ForeignKey(Usuario, on_delete=models.SET_NULL, null=True)
    notas = models.TextField(blank=True)
    numero_comprobante = models.CharField(max_length=100, blank=True)
    comprobante_imagen = models.ImageField(upload_to='comprobantes/', blank=True, null=True)

    class Meta:
        ordering = ['-fecha_pago']

    def __str__(self):
        return f"{self.Deportista} - ${self.monto} ({self.fecha_pago.strftime('%Y-%m-%d')})"