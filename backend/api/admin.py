from django.contrib import admin
from .models import Usuario, Deportista, Tiempo, ConfigPago

admin.site.register(Usuario)
admin.site.register(Deportista)
admin.site.register(Tiempo)
admin.site.register(ConfigPago)