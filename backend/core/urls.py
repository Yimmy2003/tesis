from django.contrib import admin
from django.http import Http404
from django.urls import path, include, re_path
from django.conf import settings
from django.views.static import serve

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/', include('api.urls')),
]


def _servir_media_publica(request, path):
    if path.startswith(('deportistas/fotos/', 'comprobantes/')):
        raise Http404
    return serve(request, path, document_root=settings.MEDIA_ROOT)


if settings.DEBUG:
    urlpatterns += [
        re_path(r'^media/(?P<path>.*)$', _servir_media_publica),
    ]
