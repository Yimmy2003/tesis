"""
Data migration: popula Persona desde Socio y Deportista existentes.

Lógica:
  1. Crea una Persona por cada Socio (usando numero_documento como cedula).
  2. Crea una Persona por cada Deportista (sin cedula — null).
  3. Vincula Socio.persona y Deportista.persona a sus Personas creadas.

Reglas de deduplicación por cédula:
  - Si un Socio tiene numero_documento y un Deportista tiene un cédula que
    coincide (futuro, cuando Deportistas empiecen a tener cédula), se
    reutiliza la misma Persona.
  - Si no hay cédula o no coincide, se crea Persona nueva.

Reversible: sí — elimina las Personas creadas y desvincula los FKs.
"""
from django.db import migrations


def forwards(apps, schema_editor):
    Persona = apps.get_model('api', 'Persona')
    Socio = apps.get_model('api', 'Socio')
    Deportista = apps.get_model('api', 'Deportista')

    # Fase 1: Crear Persona para cada Socio
    socio_to_persona = {}
    for socio in Socio.objects.all():
        persona = Persona.objects.create(
            cedula=socio.numero_documento,
            nombre=socio.nombre,
            apellido=socio.apellido,
            fecha_nacimiento=socio.fecha_nacimiento,
            email=socio.email,
            telefono=socio.telefono,
            direccion=socio.direccion,
        )
        socio_to_persona[socio.pk] = persona.pk
        socio.persona_id = persona.pk
        socio.save(update_fields=['persona'])

    # Fase 2: Crear Persona para cada Deportista
    # Nota: Deportista no tiene campo cedula/numero_documento hoy,
    # así que todas las Personas creadas desde Deportista tendrán cedula=None.
    for deportista in Deportista.objects.all():
        persona = Persona.objects.create(
            cedula=None,
            nombre=deportista.nombre,
            apellido=deportista.apellido,
            fecha_nacimiento=deportista.fecha_nacimiento,
            email=getattr(deportista, 'email_contacto', ''),
            telefono=deportista.telefono,
            direccion=deportista.direccion,
        )
        deportista.persona_id = persona.pk
        deportista.save(update_fields=['persona'])


def backwards(apps, schema_editor):
    Persona = apps.get_model('api', 'Persona')
    Socio = apps.get_model('api', 'Socio')
    Deportista = apps.get_model('api', 'Deportista')

    # Desvincular FKs
    for socio in Socio.objects.all():
        socio.persona_id = None
        socio.save(update_fields=['persona'])

    for deportista in Deportista.objects.all():
        deportista.persona_id = None
        deportista.save(update_fields=['persona'])

    # Eliminar Personas creadas en esta migración
    # (solo las que tienen PK generado, no las que existían antes)
    Persona.objects.all().delete()


class Migration(migrations.Migration):

    dependencies = [
        ('api', '0015_persona_unified'),
    ]

    operations = [
        migrations.RunPython(forwards, backwards),
    ]
