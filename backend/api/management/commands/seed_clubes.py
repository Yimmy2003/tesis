from django.core.management.base import BaseCommand
from api.models import Club


class Command(BaseCommand):
    help = 'Crea los clubes iniciales del sistema incluyendo Liga Cantonal'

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

        liga, created = Club.objects.get_or_create(
            nombre='Liga Cantonal',
            defaults={
                'descripcion': 'Liga Cantonal para deportistas sin club real asignado.',
                'es_liga_cantonal': True,
            }
        )
        if created:
            self.stdout.write(self.style.SUCCESS(f'Liga Cantonal creada: {liga.nombre}'))
        else:
            if not liga.es_liga_cantonal:
                liga.es_liga_cantonal = True
                liga.save()
                self.stdout.write(self.style.SUCCESS('Liga Cantonal actualizada con es_liga_cantonal=True'))
            else:
                self.stdout.write(f'Liga Cantonal ya existe: {liga.nombre}')
