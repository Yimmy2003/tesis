from django.urls import path, include
from rest_framework.routers import DefaultRouter

from .views import (
    UsuarioViewSet, DeportistaViewSet,
    TiempoViewSet, TarifaViewSet, PagoHistorialViewSet,
    ClubViewSet, AsistenciaViewSet, HorarioViewSet,
    SocioViewSet, PertenenciaSocioClubViewSet,
    SocioDeportistaViewSet,
    ParticipacionCompetenciaViewSet,
    CartaJustificacionViewSet, EventoViewSet,
    ParticipacionEventoViewSet, GananciaDeportistaViewSet,
    ReporteViewSet,
)
from .auth_views import login_view, logout_view

router = DefaultRouter()
router.register(r'usuarios', UsuarioViewSet)
router.register(r'deportistas', DeportistaViewSet)
router.register(r'tiempos', TiempoViewSet)
router.register(r'tarifa', TarifaViewSet)
router.register(r'config-pago', TarifaViewSet, basename='config-pago')
router.register(r'pagos', PagoHistorialViewSet)
router.register(r'clubes', ClubViewSet)
router.register(r'asistencias', AsistenciaViewSet)
router.register(r'horarios', HorarioViewSet)
router.register(r'socios', SocioViewSet)
router.register(r'pertenencias', PertenenciaSocioClubViewSet)
router.register(r'socio-deportistas', SocioDeportistaViewSet)
router.register(r'participaciones', ParticipacionCompetenciaViewSet)
router.register(r'cartas', CartaJustificacionViewSet)
router.register(r'eventos', EventoViewSet)
router.register(r'participaciones-evento', ParticipacionEventoViewSet)
router.register(r'ganancias', GananciaDeportistaViewSet)
router.register(r'reportes', ReporteViewSet, basename='reportes')

urlpatterns = [
    path('', include(router.urls)),
    path('auth/login/', login_view, name='token_obtain_pair'),
    path('auth/logout/', logout_view, name='token_refresh'),
]