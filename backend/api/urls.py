from django.urls import path, include
from rest_framework.routers import DefaultRouter

from .views import (
    UsuarioViewSet, DeportistaViewSet, 
    TiempoViewSet, ConfigPagoViewSet, PagoHistorialViewSet,
    ClubViewSet, AsistenciaViewSet
)
from .auth_views import login_view, logout_view

router = DefaultRouter()
router.register(r'usuarios', UsuarioViewSet)
router.register(r'deportistas', DeportistaViewSet)
router.register(r'tiempos', TiempoViewSet)
router.register(r'config-pago', ConfigPagoViewSet)
router.register(r'pagos', PagoHistorialViewSet)
router.register(r'clubes', ClubViewSet)
router.register(r'asistencias', AsistenciaViewSet)

urlpatterns = [
    path('', include(router.urls)),
    path('auth/login/', login_view, name='token_obtain_pair'),
    path('auth/logout/', logout_view, name='token_refresh'),
]