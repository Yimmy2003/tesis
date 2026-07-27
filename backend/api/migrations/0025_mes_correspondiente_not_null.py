from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('api', '0024_backfill_mes_correspondiente'),
    ]

    operations = [
        migrations.AlterField(
            model_name='pagohistorial',
            name='mes_correspondiente',
            field=models.DateField(
                help_text='Mes que cubre este pago. Día siempre es 1.'
            ),
        ),
    ]
