from django.db import migrations


def backfill_mes_correspondiente(apps, schema_editor):
    PagoHistorial = apps.get_model('api', 'PagoHistorial')
    for pago in PagoHistorial.objects.filter(mes_correspondiente__isnull=True):
        pago.mes_correspondiente = pago.fecha_pago.replace(day=1)
        pago.save(update_fields=['mes_correspondiente'])


def reverse(apps, schema_editor):
    pass


class Migration(migrations.Migration):

    dependencies = [
        ('api', '0023_pagohistorial_mes_correspondiente'),
    ]

    operations = [
        migrations.RunPython(backfill_mes_correspondiente, reverse),
    ]
