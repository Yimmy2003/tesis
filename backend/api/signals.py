from django.db.models.signals import post_save, post_delete
from django.dispatch import receiver
from django.utils import timezone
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
    """Si un deportista menor pierde todos sus socios, se desactiva.
    Excepcion: deportistas de Liga Cantonal nunca se desactivan por esta razon."""
    deportista = instance.deportista
    club = deportista.club
    if club is not None and getattr(club, 'es_liga_cantonal', False):
        return
    if deportista.persona and deportista.persona.fecha_nacimiento:
        hoy = timezone.localdate()
        fn = deportista.persona.fecha_nacimiento
        edad = hoy.year - fn.year - (
            (hoy.month, hoy.day) < (fn.month, fn.day)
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
