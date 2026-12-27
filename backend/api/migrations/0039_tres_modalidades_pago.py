from django.db import migrations, models


def diario_a_por_sesion(apps, schema_editor):
    Deportista = apps.get_model('api', 'Deportista')
    Deportista.objects.filter(modalidad_pago='DIARIO').update(modalidad_pago='POR_SESION')


class Migration(migrations.Migration):

    dependencies = [
        ('api', '0038_unify_eventos_competencias'),
    ]

    operations = [
        migrations.RunPython(diario_a_por_sesion, migrations.RunPython.noop),
        migrations.AlterField(
            model_name='deportista',
            name='modalidad_pago',
            field=models.CharField(
                choices=[('MENSUAL', 'Mensual'), ('SEMANAL', 'Semanal'), ('POR_SESION', 'Por sesión')],
                default='MENSUAL',
                max_length=20,
            ),
        ),
    ]
