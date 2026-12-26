from django.contrib import admin
from .models import (
    Usuario, Deportista, Representante, Tiempo, Tarifa, Categoria,
    PagoHistorial, Club, Asistencia, Horario, Socio, PertenenciaSocioClub,
    SocioDeportista, Competencia, ParticipacionCompetencia, CartaJustificacion,
    Evento, ParticipacionEvento, GananciaDeportista
)

admin.site.register(Usuario)
admin.site.register(Deportista)
admin.site.register(Representante)
admin.site.register(Tiempo)
admin.site.register(Tarifa)
admin.site.register(Categoria)
admin.site.register(PagoHistorial)
admin.site.register(Club)
admin.site.register(Asistencia)
admin.site.register(Horario)
admin.site.register(Socio)
admin.site.register(PertenenciaSocioClub)
admin.site.register(SocioDeportista)
admin.site.register(Competencia)
admin.site.register(ParticipacionCompetencia)
admin.site.register(CartaJustificacion)
admin.site.register(Evento)
admin.site.register(ParticipacionEvento)
admin.site.register(GananciaDeportista)