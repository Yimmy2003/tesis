from django.contrib import admin
from .models import Usuario, Deportista, Representante, Tiempo, ConfigPago, Categoria, PagoHistorial, Club, Asistencia

admin.site.register(Usuario)
admin.site.register(Deportista)
admin.site.register(Representante)
admin.site.register(Tiempo)
admin.site.register(ConfigPago)
admin.site.register(Categoria)
admin.site.register(PagoHistorial)
admin.site.register(Club)
admin.site.register(Asistencia)