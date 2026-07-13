from django.db.models.signals import post_save, post_delete
from django.dispatch import receiver
from .models import Socio, SocioDeportista, PertenenciaSocioClub


@receiver(post_save, sender=Socio)
def on_socio_estado_changed(sender, instance, **kwargs):
    """Cuando un socio cambia de estado, desactivar sus vínculos."""
    if instance.estado != 'ACTIVO':
        SocioDeportista.objects.filter(
            socio__socio=instance,
            activo=True
        ).update(activo=False)


@receiver(post_delete, sender=SocioDeportista)
@receiver(post_save, sender=SocioDeportista)
def on_socio_deportista_changed(sender, instance, **kwargs):
    """Si un deportista menor pierde todos sus socios, se desactiva."""
    deportista = instance.deportista
    if deportista.fecha_nacimiento:
        from datetime import date
        hoy = date.today()
        edad = hoy.year - deportista.fecha_nacimiento.year - (
            (hoy.month, hoy.day) < (deportista.fecha_nacimiento.month, deportista.fecha_nacimiento.day)
        )
        if edad < 18 and deportista.club is not None:
            socios_activos = SocioDeportista.objects.filter(
                deportista=deportista,
                activo=True
            ).count()
            if socios_activos == 0:
                deportista.activo = False
                deportista.save()


@receiver(post_save, sender=PertenenciaSocioClub)
def on_pertenencia_socio_changed(sender, instance, **kwargs):
    """Si la pertenencia del socio se desactiva, desactivar vínculos."""
    if instance.estado != 'ACTIVO':
        SocioDeportista.objects.filter(
            socio=instance,
            activo=True
        ).update(activo=False)
