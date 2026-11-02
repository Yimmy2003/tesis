import os

from django.core.management.base import BaseCommand, CommandError

from api.models import Usuario


class Command(BaseCommand):
    help = (
        'Crea o actualiza el usuario administrador usando ADMIN_PASSWORD '
        '(y opcionalmente ADMIN_EMAIL / ADMIN_USERNAME).'
    )

    def handle(self, *args, **options):
        password = os.environ.get('ADMIN_PASSWORD')
        if not password:
            raise CommandError(
                'Debes definir la variable de entorno ADMIN_PASSWORD antes de crear el admin.'
            )

        email = os.environ.get('ADMIN_EMAIL', 'admin@aqua.com').strip().lower()
        username = os.environ.get('ADMIN_USERNAME', 'admin').strip()
        first_name = os.environ.get('ADMIN_FIRST_NAME', 'Administrador').strip()
        last_name = os.environ.get('ADMIN_LAST_NAME', 'Principal').strip()

        if len(password) < 8:
            raise CommandError('ADMIN_PASSWORD debe tener al menos 8 caracteres.')

        user = Usuario.objects.filter(email=email).first()
        if user is None:
            user = Usuario.objects.filter(username=username).first()

        if user is None:
            user = Usuario(username=username, email=email)

        user.email = email
        if not Usuario.objects.exclude(pk=user.pk).filter(username=username).exists():
            user.username = username
        user.first_name = first_name
        user.last_name = last_name
        user.rol = Usuario.Rol.ADMIN
        user.is_staff = True
        user.is_superuser = True
        user.set_password(password)
        user.save()

        self.stdout.write(
            self.style.SUCCESS(f'Administrador listo: {email} (usuario: {user.username})')
        )
