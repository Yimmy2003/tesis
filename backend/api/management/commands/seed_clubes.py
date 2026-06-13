from django.core.management.base import BaseCommand
from api.models import Club


class Command(BaseCommand):
    help = 'Crea los 3 clubes iniciales del sistema'

    def handle(self, *args, **options):
        clubes = [
            {
                'nombre': 'Club Acuático Nacional',
                'descripcion': 'Club deportivo de natación de nivel nacional con trayectoria en competencias internacionales.',
            },
            {
                'nombre': 'Club Nadadores Unidos',
                'descripcion': 'Club enfocado en la formación de nadadores juveniles y preparación competitiva.',
            },
            {
                'nombre': 'Club Acuático Regional',
                'descripcion': 'Club regional dedicado a la promoción del deporte acuático en la comunidad.',
            },
        ]

        for data in clubes:
            club, created = Club.objects.get_or_create(
                nombre=data['nombre'],
                defaults={'descripcion': data['descripcion']}
            )
            if created:
                self.stdout.write(self.style.SUCCESS(f'Club creado: {club.nombre}'))
            else:
                self.stdout.write(f'Club ya existe: {club.nombre}')
