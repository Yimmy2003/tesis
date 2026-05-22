from django.contrib import admin
from .models import Usuario, Deportista, Tiempo, ConfigPago, Categoria, PagoHistorial

admin.site.register(Usuario)
admin.site.register(Deportista)
admin.site.register(Tiempo)
admin.site.register(ConfigPago)
admin.site.register(Categoria)
admin.site.register(PagoHistorial)