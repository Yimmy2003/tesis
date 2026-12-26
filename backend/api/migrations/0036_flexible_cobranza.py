from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    dependencies = [
        ('api', '0035_alter_usuario_fecha_alta'),
    ]

    operations = [
        migrations.AddField(
            model_name='deportista',
            name='modalidad_pago',
            field=models.CharField(choices=[('MENSUAL', 'Mensual'), ('SEMANAL', 'Semanal'), ('POR_SESION', 'Por sesión'), ('DIARIO', 'Diario')], default='MENSUAL', max_length=20),
        ),
        migrations.AddField(
            model_name='deportista',
            name='monto_personalizado',
            field=models.DecimalField(blank=True, decimal_places=2, max_digits=10, null=True),
        ),
        migrations.AddField(
            model_name='tarifa',
            name='monto_semanal',
            field=models.DecimalField(decimal_places=2, default=0, max_digits=10),
        ),
        migrations.AddField(
            model_name='tarifa',
            name='monto_sesion',
            field=models.DecimalField(decimal_places=2, default=0, max_digits=10),
        ),
        migrations.AddField(
            model_name='pagohistorial',
            name='tipo_cobertura',
            field=models.CharField(choices=[('MES', 'Mes'), ('SEMANA', 'Semana'), ('SESION', 'Sesión')], default='MES', max_length=20),
        ),
        migrations.AddField(
            model_name='pagohistorial',
            name='periodo_inicio',
            field=models.DateField(blank=True, help_text='Inicio del periodo cubierto (semana/sesión/mes)', null=True),
        ),
        migrations.AddField(
            model_name='pagohistorial',
            name='periodo_fin',
            field=models.DateField(blank=True, help_text='Fin del periodo cubierto', null=True),
        ),
        migrations.AddField(
            model_name='pagohistorial',
            name='asistencia',
            field=models.ForeignKey(blank=True, help_text='Sesión cubierta (para modalidad por sesión)', null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='pagos', to='api.asistencia'),
        ),
        migrations.AlterField(
            model_name='pagohistorial',
            name='mes_correspondiente',
            field=models.DateField(blank=True, help_text='Mes que cubre este pago. Día siempre es 1.', null=True),
        ),
    ]
