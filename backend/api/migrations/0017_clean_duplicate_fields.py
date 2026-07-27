"""
Migración de limpieza: elimina los campos duplicados de Socio y Deportista
que ahora viven en Persona, y hace que el FK persona sea obligatorio.

IMPORTANTE: Ejecutar SOLO después de que 0016 (data) haya corrido exitosamente
y se haya verificado que todos los registros tienen persona asignado.

Reversible: restaura los campos eliminados (pero SIN datos — los datos están en Persona).
"""
import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('api', '0016_data_persona'),
    ]

    operations = [
        # === SOCIO: eliminar campos movidos a Persona ===
        migrations.RemoveField(
            model_name='socio',
            name='numero_documento',
        ),
        migrations.RemoveField(
            model_name='socio',
            name='nombre',
        ),
        migrations.RemoveField(
            model_name='socio',
            name='apellido',
        ),
        migrations.RemoveField(
            model_name='socio',
            name='fecha_nacimiento',
        ),
        migrations.RemoveField(
            model_name='socio',
            name='email',
        ),
        migrations.RemoveField(
            model_name='socio',
            name='telefono',
        ),
        migrations.RemoveField(
            model_name='socio',
            name='direccion',
        ),

        # === DEPORTISTA: eliminar campos movidos a Persona ===
        migrations.RemoveField(
            model_name='deportista',
            name='nombre',
        ),
        migrations.RemoveField(
            model_name='deportista',
            name='apellido',
        ),
        migrations.RemoveField(
            model_name='deportista',
            name='fecha_nacimiento',
        ),
        migrations.RemoveField(
            model_name='deportista',
            name='direccion',
        ),
        migrations.RemoveField(
            model_name='deportista',
            name='email_contacto',
        ),
        migrations.RemoveField(
            model_name='deportista',
            name='telefono',
        ),

        # === Hacer persona obligatorio en ambos ===
        migrations.AlterField(
            model_name='socio',
            name='persona',
            field=models.OneToOneField(
                on_delete=django.db.models.deletion.CASCADE,
                related_name='socio',
                to='api.persona',
            ),
        ),
        migrations.AlterField(
            model_name='deportista',
            name='persona',
            field=models.OneToOneField(
                on_delete=django.db.models.deletion.CASCADE,
                related_name='deportista',
                to='api.persona',
            ),
        ),
    ]
