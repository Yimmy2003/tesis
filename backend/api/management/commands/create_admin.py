from django.core.management.base import BaseCommand
from api.models import Usuario

class Command(BaseCommand):
    help = 'Crea un usuario admin'

    def handle(self, *args, **options):
        if not Usuario.objects.filter(email='admin@aqua.com').exists():
            u = Usuario(
                username='admin',
                email='admin@aqua.com',
                first_name='Administrador',
                last_name='Principal',
                rol='admin',
                is_staff=True,
                is_superuser=True
            )
            u.set_password('admin123')
            u.save()
            self.stdout.write(self.style.SUCCESS('Usuario admin creado: admin@aqua.com / admin123'))
        else:
            self.stdout.write('El usuario admin ya existe')