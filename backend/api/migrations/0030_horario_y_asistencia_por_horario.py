from django.db import migrations, models
import django.db.models.deletion


def crear_horario_default(apps, schema_editor):
    Horario = apps.get_model('api', 'Horario')
    Horario.objects.create(hora='07:00', etiqueta='Única')


def asignar_horario_default(apps, schema_editor):
    Asistencia = apps.get_model('api', 'Asistencia')
    Horario = apps.get_model('api', 'Horario')
    horario_default = Horario.objects.filter(etiqueta='Única', hora='07:00').first()
    if horario_default:
        Asistencia.objects.all().update(horario=horario_default)


def reverse_defaults(apps, schema_editor):
    pass


class Migration(migrations.Migration):

    dependencies = [
        ('api', '0029_configpago_dia_limite_pagos'),
    ]

    operations = [
        migrations.CreateModel(
            name='Horario',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('hora', models.TimeField()),
                ('etiqueta', models.CharField(blank=True, default='', max_length=60)),
                ('activo', models.BooleanField(default=True)),
                ('lunes', models.BooleanField(default=True)),
                ('martes', models.BooleanField(default=True)),
                ('miercoles', models.BooleanField(default=True)),
                ('jueves', models.BooleanField(default=True)),
                ('viernes', models.BooleanField(default=True)),
                ('sabado', models.BooleanField(default=False)),
                ('domingo', models.BooleanField(default=False)),
                ('creado_en', models.DateTimeField(auto_now_add=True)),
                ('actualizado_en', models.DateTimeField(auto_now=True)),
            ],
            options={
                'verbose_name': 'Horario',
                'verbose_name_plural': 'Horarios',
                'ordering': ['hora', 'etiqueta'],
            },
        ),
        migrations.AddField(
            model_name='deportista',
            name='horarios',
            field=models.ManyToManyField(blank=True, related_name='deportistas', to='api.horario'),
        ),
        migrations.RunPython(crear_horario_default, reverse_defaults),
        migrations.AddField(
            model_name='asistencia',
            name='horario',
            field=models.ForeignKey(null=True, on_delete=django.db.models.deletion.PROTECT, related_name='asistencias', to='api.horario'),
        ),
        migrations.RunPython(asignar_horario_default, reverse_defaults),
        migrations.AlterField(
            model_name='asistencia',
            name='horario',
            field=models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name='asistencias', to='api.horario'),
        ),
        migrations.AlterUniqueTogether(
            name='asistencia',
            unique_together={('deportista', 'fecha', 'horario')},
        ),
        migrations.RemoveField(
            model_name='asistencia',
            name='sesion',
        ),
    ]