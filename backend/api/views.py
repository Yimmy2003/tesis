import logging
import mimetypes
from datetime import date, timedelta
from decimal import Decimal
from pathlib import Path
from urllib.parse import quote

from django.conf import settings
from django.http import FileResponse, HttpResponse
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, BasePermission
from rest_framework.pagination import PageNumberPagination
from rest_framework.exceptions import ValidationError, PermissionDenied, NotFound
from django.db import transaction
from django.db.models import ProtectedError
from django.utils import timezone

logger = logging.getLogger(__name__)

from .models import (
    Persona, Usuario, Deportista, Representante, Tiempo, ConfigPago, PagoHistorial,
    Club, Asistencia, Horario, Socio, PertenenciaSocioClub, SocioDeportista,
    Competencia, ParticipacionCompetencia
)
from .serializers import (
    UsuarioSerializer, UsuarioCreateSerializer,
    DeportistaSerializer, DeportistaCreateSerializer,
    RepresentanteCreateSerializer,
    TiempoSerializer, TiempoCreateSerializer,
    ConfigPagoSerializer, PagoDeportistaSerializer, AsistenciaLoteSerializer,
    PagoHistorialSerializer, PagoHistorialCreateSerializer,
    ClubSerializer, ClubCreateSerializer,
    AsistenciaSerializer, AsistenciaCreateSerializer, HorarioSerializer,
    SocioSerializer, SocioCreateSerializer,
    PertenenciaSocioClubSerializer,
    SocioDeportistaSerializer, SocioDeportistaCreateSerializer,
    CompetenciaSerializer, CompetenciaCreateSerializer,
    ParticipacionCompetenciaSerializer, ParticipacionCompetenciaCreateSerializer
)


class DeportistaPagination(PageNumberPagination):
    page_size = 20
    page_size_query_param = 'page_size'
    max_page_size = 100


def _formatear_tiempo_en_novato(fecha):
    if not fecha:
        return None
    delta = timezone.localtime() - fecha
    dias = delta.days
    meses = dias // 30
    return f"{meses} meses ({dias} días)"


class IsAdminUser(BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.rol == 'admin'


def _archivo_media_protegido(nombre):
    """Resuelve un archivo de MEDIA_ROOT sin permitir salir de esa raíz."""
    if not nombre:
        raise NotFound('Archivo no disponible')

    raiz = Path(settings.MEDIA_ROOT).resolve()
    ruta = (raiz / str(nombre)).resolve()
    if not ruta.is_relative_to(raiz) or not ruta.is_file():
        raise NotFound('Archivo no disponible')
    return ruta


def _respuesta_media_protegida(ruta):
    """Entrega el archivo con FileResponse en desarrollo o delega a Nginx.

    En producción solo se devuelve el header X-Accel-Redirect; el archivo
    nunca se lee desde Django. Nginx debe tener una location `internal`
    apuntando a MEDIA_ROOT para el prefijo MEDIA_PROTECTED_URL.
    """
    content_type = mimetypes.guess_type(ruta.name)[0] or 'application/octet-stream'

    if settings.DEBUG:
        response = FileResponse(open(ruta, 'rb'), content_type=content_type)
    else:
        raiz = Path(settings.MEDIA_ROOT).resolve()
        nombre_relativo = ruta.relative_to(raiz).as_posix()
        response = HttpResponse(content_type=content_type)
        response['X-Accel-Redirect'] = (
            f"{settings.MEDIA_PROTECTED_URL.rstrip('/')}/"
            f"{quote(nombre_relativo, safe='/')}"
        )

    response['Cache-Control'] = 'private, no-store'
    response['X-Content-Type-Options'] = 'nosniff'
    return response


class UsuarioViewSet(viewsets.ModelViewSet):
    queryset = Usuario.objects.filter(rol='profesor')
    permission_classes = [IsAuthenticated]

    def get_serializer_class(self):
        if self.action == 'create':
            return UsuarioCreateSerializer
        return UsuarioSerializer

    def get_permissions(self):
        if self.action in ['destroy', 'create', 'update', 'partial_update']:
            return [IsAdminUser()]
        return [IsAuthenticated()]

    def perform_create(self, serializer):
        user = serializer.save()
        logger.info('Usuario creado: %s por %s', user.email, self.request.user)

    def perform_destroy(self, instance):
        logger.warning('Usuario eliminado: %s por %s', instance.email, self.request.user)
        instance.delete()

    @action(detail=True, methods=['post'])
    def set_novato(self, request, pk=None):
        usuario = self.get_object()
        serializer = UsuarioCreateSerializer(usuario, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class ClubViewSet(viewsets.ModelViewSet):
    queryset = Club.objects.all()
    serializer_class = ClubSerializer
    permission_classes = [IsAuthenticated]

    def get_serializer_class(self):
        if self.action in ['create', 'update', 'partial_update']:
            return ClubCreateSerializer
        return ClubSerializer

    def get_permissions(self):
        if self.action in ['create', 'update', 'partial_update', 'destroy']:
            return [IsAdminUser()]
        return [IsAuthenticated()]

    def get_queryset(self):
        from django.db.models import Count, Q
        queryset = Club.objects.annotate(
            _deportistas_count=Count('deportistas', filter=Q(deportistas__activo=True))
        )
        activo = self.request.query_params.get('activo')
        if activo == 'true':
            queryset = queryset.filter(activo=True)
        elif activo == 'false':
            queryset = queryset.filter(activo=False)
        return queryset

    @action(detail=False, methods=['get'])
    def activos(self, request):
        from django.db.models import Count, Q
        clubes = Club.objects.filter(activo=True).order_by('nombre').annotate(
            _deportistas_count=Count('deportistas', filter=Q(deportistas__activo=True))
        )
        serializer = ClubSerializer(clubes, many=True)
        return Response(serializer.data)


def _categoria_fecha_range(categoria, today=None):
    """Devuelve (fecha_min, fecha_max) de fecha_nacimiento para una categoría."""
    if today is None:
        today = timezone.localdate()
    if categoria == 'menor':
        return (today - timedelta(days=365 * 6) + timedelta(days=1), today)
    if categoria in ('6', '7', '8', '9', '10', '11', '12'):
        edad = int(categoria)
        return (today.replace(year=today.year - edad - 1) + timedelta(days=1),
                today.replace(year=today.year - edad))
    rangos = {'13-14': (13, 14), '15-17': (15, 17), '18-24': (18, 24)}
    if categoria in rangos:
        edad_min, edad_max = rangos[categoria]
        return (today.replace(year=today.year - edad_max - 1) + timedelta(days=1),
                today.replace(year=today.year - edad_min))
    if categoria == '25+':
        return (date.min, today.replace(year=today.year - 25))
    return None


class DeportistaViewSet(viewsets.ModelViewSet):
    queryset = Deportista.objects.all()
    permission_classes = [IsAuthenticated]
    pagination_class = DeportistaPagination

    def get_serializer_class(self):
        if self.action == 'create':
            return DeportistaCreateSerializer
        return DeportistaSerializer

    def get_permissions(self):
        return [IsAuthenticated()]

    def get_queryset(self):
        from django.db.models import Prefetch
        queryset = Deportista.objects.select_related('club').prefetch_related(
            'representantes',
            Prefetch(
                'asistencias',
                queryset=Asistencia.objects.order_by('-fecha')[:1],
                to_attr='_prefetched_ultima_asistencia',
            ),
            Prefetch(
                'socios_responsables',
                queryset=SocioDeportista.objects.filter(activo=True).select_related('socio__socio'),
                to_attr='_socio_vinculos',
            ),
        )
        
        activo = self.request.query_params.get('activo')
        if activo == 'true':
            queryset = queryset.filter(activo=True)
        elif activo == 'false':
            queryset = queryset.filter(activo=False)
        
        categoria = self.request.query_params.get('categoria')
        if categoria:
            rango = _categoria_fecha_range(categoria)
            if rango:
                fecha_min, fecha_max = rango
                queryset = queryset.filter(
                    persona__fecha_nacimiento__gte=fecha_min,
                    persona__fecha_nacimiento__lte=fecha_max,
                )
        
        es_novato = self.request.query_params.get('es_novato')
        if es_novato == 'true':
            queryset = queryset.filter(es_novato=True)
        elif es_novato == 'false':
            queryset = queryset.filter(es_novato=False)

        club = self.request.query_params.get('club')
        if club:
            queryset = queryset.filter(club_id=club)

        buscar = self.request.query_params.get('buscar')
        if buscar:
            from django.db.models import Q
            queryset = queryset.filter(
                Q(persona__nombre__icontains=buscar) |
                Q(persona__apellido__icontains=buscar) |
                Q(persona__cedula__icontains=buscar)
            )

        return queryset.order_by('persona__apellido', 'persona__nombre')

    @action(detail=True, methods=['get'])
    def foto(self, request, pk=None):
        deportista = self.get_object()
        nombre = deportista.foto.name if deportista.foto else None
        return _respuesta_media_protegida(_archivo_media_protegido(nombre))

    @action(detail=False, methods=['get'])
    def por_horario(self, request):
        horario_id = request.query_params.get('horario')
        if not horario_id or not horario_id.isdigit():
            raise ValidationError({'horario': 'Debe indicar el id de un horario'})

        horario = Horario.objects.filter(pk=horario_id, activo=True).first()
        if not horario:
            raise ValidationError({'horario': 'El horario no existe o está desactivado'})

        deportistas = Deportista.objects.filter(
            horarios=horario, activo=True
        ).select_related('club', 'persona').order_by('persona__apellido', 'persona__nombre')

        return Response(
            DeportistaSerializer(deportistas, many=True, context={'request': request}).data
        )

    def perform_destroy(self, instance):
        try:
            instance.delete()
        except ProtectedError:
            raise ValidationError(
                'No se puede eliminar: el deportista tiene pagos registrados en el '
                'historial. Desactívelo con activo=False para retirarlo del sistema.'
            )

    def perform_update(self, serializer):
        representantes_data = self.request.data.get('representantes')
        if isinstance(representantes_data, str):
            try:
                import json
                representantes_data = json.loads(representantes_data)
            except (json.JSONDecodeError, TypeError):
                representantes_data = None

        socio_id_raw = self.request.data.get('socio_id')
        if isinstance(socio_id_raw, str) and socio_id_raw.isdigit():
            socio_id = int(socio_id_raw)
        elif isinstance(socio_id_raw, int):
            socio_id = socio_id_raw
        elif socio_id_raw == '' or socio_id_raw is None:
            socio_id = None
        else:
            socio_id = None

        numero_documento = self.request.data.get('numero_documento')

        deportista = serializer.save()

        if numero_documento is not None:
            cedula_value = numero_documento.strip() if isinstance(numero_documento, str) else ''
            persona = deportista.persona
            if cedula_value:
                existing = Persona.objects.filter(cedula=cedula_value).exclude(pk=persona.pk).first()
                if existing:
                    from rest_framework.exceptions import ValidationError
                    has_deportista = Deportista.objects.filter(persona=existing).exists()
                    has_socio = Socio.objects.filter(persona=existing).exists()
                    if has_deportista:
                        raise ValidationError({
                            'numero_documento': 'Ya existe un deportista registrado con este número de documento'
                        })
                    if has_socio:
                        raise ValidationError({
                            'numero_documento': (
                                'Este número de documento ya está registrado para un socio. '
                                'Si el deportista es la misma persona, edite el socio existente '
                                'para vincularlo como deportista.'
                            )
                        })
            persona.cedula = cedula_value or None
            persona.save()
        if representantes_data is not None:
            from .serializers import RepresentanteCreateSerializer
            for rep_data in representantes_data:
                rep_serializer = RepresentanteCreateSerializer(data=rep_data)
                rep_serializer.is_valid(raise_exception=True)
            with transaction.atomic():
                Representante.objects.filter(deportista=deportista).delete()
                for rep_data in representantes_data:
                    Representante.objects.create(deportista=deportista, **rep_data)

        if socio_id_raw is not None:
            with transaction.atomic():
                SocioDeportista.objects.filter(deportista=deportista).update(activo=False)
                if socio_id:
                    socio = Socio.objects.filter(pk=socio_id, estado='ACTIVO').first()
                    if socio:
                        pertenencia = PertenenciaSocioClub.objects.filter(
                            socio=socio, estado='ACTIVO'
                        ).first()
                        if pertenencia:
                            vinculo, _ = SocioDeportista.objects.get_or_create(
                                socio=pertenencia,
                                deportista=deportista,
                                defaults={
                                    'tipo_responsabilidad': 'PROPIO',
                                    'es_responsable_principal': True,
                                },
                            )
                            vinculo.activo = True
                            vinculo.save()

    @action(detail=True, methods=['patch'])
    def toggle_activo(self, request, pk=None):
        deportista = self.get_object()
        nuevo_estado = not deportista.activo
        Deportista.objects.filter(pk=pk).update(activo=nuevo_estado)
        deportista.refresh_from_db()
        logger.info(
            'Deportista %s: activo=%s por %s',
            deportista, 'activado' if nuevo_estado else 'desactivado', request.user
        )
        serializer = self.get_serializer(deportista)
        return Response(serializer.data)

    @action(detail=True, methods=['patch'])
    def novato(self, request, pk=None):
        deportista = self.get_object()
        action_type = request.data.get('action')
        
        if action_type == 'asignar':
            Deportista.objects.filter(pk=pk).update(
                es_novato=True,
                fecha_entrada_novato=timezone.localtime()
            )
            logger.info('Deportista %s: novato asignado por %s', deportista, request.user)
        elif action_type in ('quitar', 'promover'):
            Deportista.objects.filter(pk=pk).update(
                es_novato=False,
                fecha_entrada_novato=None
            )
            logger.info('Deportista %s: promovido a nadador por %s', deportista, request.user)
        
        Deportista.refresh_from_db(deportista)
        serializer = self.get_serializer(deportista)
        return Response(serializer.data)

    @action(detail=True, methods=['get'])
    def meses_adeudados(self, request, pk=None):
        deportista = self.get_object()
        meses = deportista.meses_adeudados()
        return Response({
            'deportista_id': pk,
            'nombre': str(deportista),
            'es_novato': deportista.es_novato,
            'meses_adeudados': [str(m) for m in meses],
            'total': len(meses),
        })

    @action(detail=False, methods=['get'], url_path='verificar-cedula')
    def verificar_cedula(self, request):
        try:
            cedula = request.query_params.get('cedula', '').strip()
            if not cedula:
                return Response({'existe': False})
            persona = Persona.objects.filter(cedula=cedula).first()
            if not persona:
                return Response({'existe': False})
            tiene_deportista = Deportista.objects.filter(persona=persona).exists()
            socio = Socio.objects.filter(persona=persona).first()
            tiene_socio = socio is not None
            es_mayor = False
            edad = None
            if persona.fecha_nacimiento:
                today = timezone.localdate()
                fn = persona.fecha_nacimiento
                edad = today.year - fn.year - ((today.month, today.day) < (fn.month, fn.day))
                es_mayor = edad >= 18
            club_id = None
            club_nombre = None
            if socio:
                pertenencia = PertenenciaSocioClub.objects.filter(
                    socio=socio, estado='ACTIVO'
                ).select_related('club').first()
                if pertenencia:
                    club_id = pertenencia.club.id
                    club_nombre = pertenencia.club.nombre
            return Response({
                'existe': True,
                'persona_id': persona.id,
                'nombre': persona.nombre,
                'apellido': persona.apellido,
                'fecha_nacimiento': persona.fecha_nacimiento.isoformat() if persona.fecha_nacimiento else None,
                'telefono': persona.telefono or '',
                'email': persona.email or '',
                'direccion': persona.direccion or '',
                'club_id': club_id,
                'club_nombre': club_nombre,
                'tiene_deportista': tiene_deportista,
                'tiene_socio': tiene_socio,
                'es_mayor_de_edad': es_mayor,
                'edad': edad,
            })
        except Exception:
            logger.exception('Error en la verificación de cédula')
            raise

    @action(detail=True, methods=['get'])
    def tiempos(self, request, pk=None):
        deportista = self.get_object()
        tiempos = Tiempo.objects.filter(Deportista=deportista).order_by('-fecha_registro')
        
        style = request.query_params.get('estilo')
        if style:
            tiempos = tiempos.filter(estilo=style)
        
        serializer = TiempoSerializer(tiempos, many=True)
        return Response(serializer.data)

    @action(detail=True, methods=['get'], url_path='tiempos-estadisticas')
    def tiempos_estadisticas(self, request, pk=None):
        from django.db.models import Min, Max, Avg, Count
        deportista = self.get_object()
        tiempos = Tiempo.objects.filter(Deportista=deportista)

        estilos = ['libre', 'espalda', 'mariposa', 'pecho']
        resultado = {}

        for estilo in estilos:
            subset = tiempos.filter(estilo=estilo)
            total = subset.count()
            if total == 0:
                resultado[estilo] = {
                    'mejor_tiempo': None,
                    'peor_tiempo': None,
                    'promedio': None,
                    'total_registros': 0,
                    'ultimo_tiempo': None,
                    'fecha_mejor_tiempo': None,
                    'ultima_fecha': None,
                }
                continue

            agg = subset.aggregate(
                mejor=Min('tiempo_segundos'),
                peor=Max('tiempo_segundos'),
                promedio=Avg('tiempo_segundos'),
            )

            ultimo = subset.order_by('-fecha_registro').first()
            mejor_registro = subset.order_by('tiempo_segundos').first()

            resultado[estilo] = {
                'mejor_tiempo': agg['mejor'],
                'peor_tiempo': agg['peor'],
                'promedio': round(agg['promedio'], 2) if agg['promedio'] else None,
                'total_registros': total,
                'ultimo_tiempo': ultimo.tiempo_segundos if ultimo else None,
                'fecha_mejor_tiempo': mejor_registro.fecha_registro.isoformat() if mejor_registro else None,
                'ultima_fecha': ultimo.fecha_registro.isoformat() if ultimo else None,
            }

        return Response(resultado)

    @action(detail=False, methods=['get'])
    def pagos_novatos(self, request):
        if request.user.rol != 'admin':
            raise PermissionDenied('Solo administradores pueden ver pagos de novatos')
        
        novatos = Deportista.objects.filter(es_novato=True)
        
        config = ConfigPago.objects.first()
        monto = config.monto_mensual if config else 0
        
        data = []
        for n in novatos:
            data.append({
                'id': n.id,
                'nombre': f"{n.persona.nombre} {n.persona.apellido}",
                'fecha_entrada_novato': n.fecha_entrada_novato,
                'tiempo_en_novato': self.get_tiempo_en_novato(n),
                'ultimo_pago_fecha': n.ultimo_pago_fecha,
                'ultimo_pago_monto': n.ultimo_pago_monto,
                'estado_pago': n.pago_al_dia(),
                'monto_actual': monto
            })
        
        return Response(data)

    @action(detail=True, methods=['post'])
    def pagar(self, request, pk=None):
        serializer = PagoDeportistaSerializer(data=request.data, context={'deportista_id': pk})
        serializer.is_valid(raise_exception=True)

        try:
            deportista = Deportista.objects.get(pk=pk)
        except Deportista.DoesNotExist:
            raise NotFound('Deportista no encontrado')

        if not deportista.activo:
            raise ValidationError({'deportista': 'No se puede registrar pago a un deportista inactivo'})

        if not deportista.es_novato:
            raise ValidationError({'deportista': 'Los nadadores (no novatos) no requieren pago'})

        monto = serializer.validated_data['monto']
        mes_correspondiente = serializer.validated_data['mes_correspondiente']
        comprobante_imagen = request.data.get('comprobante_imagen')
        if comprobante_imagen:
            allowed_types = ['image/jpeg', 'image/png', 'application/pdf']
            if hasattr(comprobante_imagen, 'content_type') and comprobante_imagen.content_type not in allowed_types:
                raise ValidationError({'comprobante_imagen': 'Solo se permiten archivos JPG, PNG o PDF'})
            max_size = 5 * 1024 * 1024
            if hasattr(comprobante_imagen, 'size') and comprobante_imagen.size > max_size:
                raise ValidationError({'comprobante_imagen': 'El archivo no puede superar 5MB'})
        with transaction.atomic():
            Deportista.objects.filter(pk=pk).update(
                estado_pago=True,
                ultimo_pago_fecha=timezone.localtime(),
                ultimo_pago_monto=monto
            )
            PagoHistorial.objects.create(
                Deportista_id=pk,
                monto=monto,
                mes_correspondiente=mes_correspondiente,
                metodo_pago=serializer.validated_data['metodo_pago'],
                usuario=request.user,
                notas=serializer.validated_data['notas'],
                numero_comprobante=serializer.validated_data['numero_comprobante'],
                comprobante_imagen=request.data.get('comprobante_imagen')
            )
        logger.info(
            'Pago registrado: deportista=%s monto=%s mes=%s metodo=%s usuario=%s',
            deportista, monto, mes_correspondiente, serializer.validated_data['metodo_pago'], request.user
        )
        return Response({'success': True})

    def get_tiempo_en_novato(self, obj):
        if obj.fecha_entrada_novato:
            delta = timezone.localtime() - obj.fecha_entrada_novato
            dias = delta.days
            meses = dias // 30
            return f"{meses} meses ({dias} días)"
        return None

    @action(detail=False, methods=['get'], url_path='pagos_novatos_basico')
    def pagos_novatos_basico(self, request):
        if request.user.rol != 'admin':
            raise PermissionDenied('Solo administradores pueden ver pagos de novatos')

        novatos = Deportista.objects.filter(es_novato=True)
        
        data = []
        for n in novatos:
            data.append({
                'id': n.id,
                'nombre': f"{n.persona.nombre} {n.persona.apellido}",
                'fecha_entrada_novato': n.fecha_entrada_novato,
                'tiempo_en_novato': self.get_tiempo_en_novato(n),
            })
        
        return Response(data)


class TiempoViewSet(viewsets.ModelViewSet):
    queryset = Tiempo.objects.select_related('Deportista', 'usuario').all()
    permission_classes = [IsAuthenticated]

    def get_serializer_class(self):
        if self.action == 'create':
            return TiempoCreateSerializer
        return TiempoSerializer

    def perform_create(self, serializer):
        serializer.save(usuario=self.request.user)

    @action(detail=False, methods=['get'])
    def historial(self, request):
        deportista_id = request.query_params.get('deportista_id')
        if not deportista_id:
            raise ValidationError({'deportista_id': 'Este parámetro es requerido'})
        
        tiempos = Tiempo.objects.filter(Deportista_id=deportista_id).order_by('-fecha_registro')
        serializer = TiempoSerializer(tiempos, many=True)
        return Response(serializer.data)


class ConfigPagoViewSet(viewsets.ModelViewSet):
    queryset = ConfigPago.objects.all()
    serializer_class = ConfigPagoSerializer
    permission_classes = [IsAuthenticated]

    def get_permissions(self):
        if self.action in ['create', 'update', 'partial_update', 'destroy']:
            return [IsAdminUser()]
        return [IsAuthenticated()]

    def get_object(self):
        obj, _ = ConfigPago.objects.get_or_create(singleton=True)
        return obj

    @action(detail=False, methods=['get', 'patch', 'put'])
    def config(self, request):
        config = self.get_object()

        if request.method in ['PATCH', 'PUT']:
            serializer = ConfigPagoSerializer(config, data=request.data, partial=request.method == 'PATCH')
            serializer.is_valid(raise_exception=True)
            serializer.save()
            return Response(serializer.data)

        serializer = ConfigPagoSerializer(config)
        return Response(serializer.data)


class PagoHistorialViewSet(viewsets.ModelViewSet):
    queryset = PagoHistorial.objects.select_related('Deportista', 'usuario', 'anulado_por').all()
    permission_classes = [IsAuthenticated]

    def get_serializer_class(self):
        if self.action == 'create':
            return PagoHistorialCreateSerializer
        return PagoHistorialSerializer

    def get_permissions(self):
        if self.action in ['destroy', 'comprobante']:
            return [IsAdminUser()]
        return [IsAuthenticated()]

    def perform_create(self, serializer):
        deportista = serializer.validated_data['Deportista']
        if not deportista.activo:
            raise ValidationError({'deportista': 'No se puede registrar pago a un deportista inactivo'})
        if not deportista.es_novato:
            raise ValidationError({'deportista': 'Los nadadores (no novatos) no requieren pago'})
        pago = serializer.save(usuario=self.request.user)
        with transaction.atomic():
            Deportista.objects.filter(pk=pago.Deportista_id).update(
                estado_pago=True,
                ultimo_pago_fecha=pago.fecha_pago,
                ultimo_pago_monto=pago.monto
            )

    @action(detail=True, methods=['get'])
    def comprobante(self, request, pk=None):
        pago = self.get_object()
        nombre = pago.comprobante_imagen.name if pago.comprobante_imagen else None
        return _respuesta_media_protegida(_archivo_media_protegido(nombre))

    @action(detail=False, methods=['get'])
    def por_deportista(self, request):
        deportista_id = request.query_params.get('deportista_id')
        if not deportista_id:
            raise ValidationError({'deportista_id': 'Este parámetro es requerido'})
        pagos = (
            PagoHistorial.objects
            .select_related('Deportista', 'usuario', 'anulado_por')
            .filter(Deportista_id=deportista_id)
            .order_by('-fecha_pago')
        )
        serializer = PagoHistorialSerializer(
            pagos, many=True, context={'request': request}
        )
        return Response(serializer.data)

    @action(detail=True, methods=['patch'])
    def anular(self, request, pk=None):
        if request.user.rol != 'admin':
            raise PermissionDenied('Solo administradores pueden anular pagos')
        pago = self.get_object()
        motivo = request.data.get('motivo_anulacion', '')
        pago.anulado = True
        pago.motivo_anulacion = motivo
        pago.anulado_por = request.user
        pago.fecha_anulacion = timezone.localtime()
        pago.save(update_fields=['anulado', 'motivo_anulacion', 'anulado_por', 'fecha_anulacion'])

        ultimo_valido = (
            PagoHistorial.objects
            .filter(Deportista_id=pago.Deportista_id, anulado=False)
            .order_by('-fecha_pago')
            .first()
        )
        if ultimo_valido:
            Deportista.objects.filter(pk=pago.Deportista_id).update(
                estado_pago=True,
                ultimo_pago_fecha=ultimo_valido.fecha_pago,
                ultimo_pago_monto=ultimo_valido.monto
            )
        else:
            Deportista.objects.filter(pk=pago.Deportista_id).update(
                estado_pago=False,
                ultimo_pago_fecha=None,
                ultimo_pago_monto=None
            )

        serializer = self.get_serializer(pago)
        return Response(serializer.data)

    @action(detail=False, methods=['get'])
    def resumen_financiero(self, request):
        if request.user.rol != 'admin':
            raise PermissionDenied('Solo administradores pueden ver el resumen financiero')
        from django.db.models import Sum, Count
        from django.db.models.functions import TruncMonth
        from datetime import timedelta, timezone as dt_timezone
        from django.utils import timezone as tz
        import calendar

        now = tz.now()
        pagos_base = PagoHistorial.objects.filter(anulado=False)

        lunes_esta_semana = now - timedelta(days=now.weekday())
        inicio_semana = lunes_esta_semana.replace(hour=0, minute=0, second=0, microsecond=0)
        pagos_semana = pagos_base.filter(fecha_pago__gte=inicio_semana)
        semana_total = pagos_semana.aggregate(total=Sum('monto'))['total'] or 0
        semana_cantidad = pagos_semana.count()

        inicio_mes = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
        pagos_mes = pagos_base.filter(fecha_pago__gte=inicio_mes)
        mes_total = pagos_mes.aggregate(total=Sum('monto'))['total'] or 0
        mes_cantidad = pagos_mes.count()

        hace_12_meses = now - timedelta(days=365)
        pagos_12m = pagos_base.filter(fecha_pago__gte=hace_12_meses)
        # Ecuador no aplica horario de verano: UTC-05:00 todo el año.
        # Un offset fijo evita depender de las tablas de zonas horarias de
        # MySQL y agrupa igual que America/Guayaquil.
        tz_ecuador = dt_timezone(timedelta(hours=-5), '-05:00')
        por_mes = (
            pagos_12m.annotate(mes=TruncMonth('fecha_pago', tzinfo=tz_ecuador))
            .values('mes')
            .annotate(total=Sum('monto'), cantidad=Count('id'))
            .order_by('mes')
        )
        por_metodo = (
            pagos_12m.values('metodo_pago')
            .annotate(total=Sum('monto'), cantidad=Count('id'))
            .order_by('metodo_pago')
        )
        total_general = pagos_12m.aggregate(total=Sum('monto'))['total'] or 0
        return Response({
            'semana': {'total': semana_total, 'cantidad': semana_cantidad},
            'mes': {'total': mes_total, 'cantidad': mes_cantidad},
            'total_general': total_general,
            'por_mes': [
                {'mes': item['mes'].strftime('%Y-%m'), 'total': item['total'], 'cantidad': item['cantidad']}
                for item in por_mes
            ],
            'por_metodo': list(por_metodo),
        })

    @action(detail=False, methods=['get'])
    def cobranza(self, request):
        """Quién me debe: novatos con deuda real (meses no pagados).

        Devuelve la lista paginada de morosos con sus meses adeudados y el
        monto por deportista, más la cartera total (suma de la deuda) y
        cuántos deben el mes actual. Sin N+1: los pagos válidos se traen
        con un solo Prefetch.
        """
        if request.user.rol != 'admin':
            raise PermissionDenied('Solo administradores pueden ver la cobranza')
        from django.db.models import Prefetch

        mes_actual = timezone.localdate().replace(day=1)
        config = ConfigPago.objects.first()
        tarifa = config.monto_mensual if config else 0

        novatos = (
            Deportista.objects
            .filter(es_novato=True)
            .select_related('persona')
            .prefetch_related(
                Prefetch(
                    'pagos',
                    queryset=PagoHistorial.objects.filter(anulado=False),
                    to_attr='_pagos_validos',
                )
            )
            .order_by('persona__apellido', 'persona__nombre')
        )

        morosos = []
        cartera = Decimal('0.00')
        morosos_actual = 0
        for n in novatos:
            fecha_ref = n.fecha_entrada_novato or n.fecha_inicio_entrenamiento
            if hasattr(fecha_ref, 'date'):
                fecha_ref = timezone.localtime(fecha_ref).date()
            inicio = fecha_ref.replace(day=1)
            pagados = {p.mes_correspondiente for p in getattr(n, '_pagos_validos', [])}
            adeudados = []
            actual = inicio
            while actual <= mes_actual:
                if actual not in pagados:
                    adeudados.append(actual)
                if actual.month == 12:
                    actual = actual.replace(year=actual.year + 1, month=1)
                else:
                    actual = actual.replace(month=actual.month + 1)
            if not adeudados:
                continue
            debe_actual = mes_actual in adeudados
            if debe_actual:
                morosos_actual += 1
            monto_total = tarifa * len(adeudados)
            cartera += monto_total
            morosos.append({
                'id': n.id,
                'nombre': n.persona.nombre,
                'apellido': n.persona.apellido,
                'tiempo_en_novato': _formatear_tiempo_en_novato(n.fecha_entrada_novato),
                'fecha_entrada_novato': n.fecha_entrada_novato,
                'meses_adeudados': [str(m) for m in adeudados],
                'meses_adeudados_count': len(adeudados),
                'debe_mes_actual': debe_actual,
                'monto_total': str(monto_total),
            })

        paginator = DeportistaPagination()
        page = paginator.paginate_queryset(morosos, request, view=self)
        response = paginator.get_paginated_response(page)
        response.data['cartera_total'] = str(cartera)
        response.data['morosos_actual'] = morosos_actual
        response.data['mes_actual'] = mes_actual.isoformat()
        response.data['tarifa_mensual'] = str(tarifa)
        response.data['dia_limite_pagos'] = config.dia_limite_pagos if config else 10
        return response


class HorarioViewSet(viewsets.ModelViewSet):
    queryset = Horario.objects.all()
    serializer_class = HorarioSerializer
    permission_classes = [IsAuthenticated]

    def get_permissions(self):
        if self.action in ['create', 'update', 'partial_update', 'destroy']:
            return [IsAdminUser()]
        return [IsAuthenticated()]

    def get_queryset(self):
        queryset = Horario.objects.all()
        activo = self.request.query_params.get('activo')
        if activo == 'true':
            queryset = queryset.filter(activo=True)
        elif activo == 'false':
            queryset = queryset.filter(activo=False)
        return queryset

    def perform_destroy(self, instance):
        try:
            instance.delete()
        except ProtectedError:
            raise ValidationError(
                'No se puede eliminar: el horario tiene asistencias asociadas. '
                'Desactívelo para dejar de usarlo y conservar el historial.'
            )


class AsistenciaViewSet(viewsets.ModelViewSet):
    queryset = Asistencia.objects.all()
    permission_classes = [IsAuthenticated]

    def get_serializer_class(self):
        if self.action in ['create', 'update', 'partial_update']:
            return AsistenciaCreateSerializer
        return AsistenciaSerializer

    def get_permissions(self):
        if self.action in ['destroy']:
            return [IsAdminUser()]
        return [IsAuthenticated()]

    def get_queryset(self):
        queryset = Asistencia.objects.select_related('deportista', 'registrado_por', 'horario').all()

        fecha = self.request.query_params.get('fecha')
        if fecha:
            queryset = queryset.filter(fecha=fecha)

        deportista_id = self.request.query_params.get('deportista_id')
        if deportista_id:
            queryset = queryset.filter(deportista_id=deportista_id)

        horario_id = self.request.query_params.get('horario')
        if horario_id:
            if horario_id.isdigit():
                queryset = queryset.filter(horario_id=horario_id)
            elif horario_id != '':
                raise ValidationError({'horario': 'Debe ser un id numérico de horario'})

        fecha_desde = self.request.query_params.get('fecha_desde')
        if fecha_desde:
            queryset = queryset.filter(fecha__gte=fecha_desde)

        fecha_hasta = self.request.query_params.get('fecha_hasta')
        if fecha_hasta:
            queryset = queryset.filter(fecha__lte=fecha_hasta)

        return queryset

    def perform_create(self, serializer):
        serializer.save(registrado_por=self.request.user)

    @action(detail=False, methods=['post'])
    def registrar_lote(self, request):
        serializer = AsistenciaLoteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        fecha = serializer.validated_data['fecha']
        horario = serializer.validated_data['horario']
        registros = serializer.validated_data['registros']

        creados = 0
        for reg in registros:
            deportista_id = reg.get('deportista')
            presente = reg.get('presente', False)
            observaciones = reg.get('observaciones', '')

            if not deportista_id:
                continue

            obj, _ = Asistencia.objects.update_or_create(
                deportista_id=deportista_id,
                fecha=fecha,
                horario=horario,
                defaults={
                    'presente': presente,
                    'observaciones': observaciones,
                    'registrado_por': request.user,
                }
            )
            creados += 1

        return Response({'success': True, 'registros_creados': creados, 'horario': horario.id})

    @action(detail=False, methods=['get'])
    def estadisticas(self, request):
        deportista_id = request.query_params.get('deportista_id')
        if not deportista_id:
            raise ValidationError({'deportista_id': 'Este parámetro es requerido'})

        horario_id = request.query_params.get('horario')
        queryset = Asistencia.objects.filter(deportista_id=deportista_id)
        if horario_id and horario_id.isdigit():
            queryset = queryset.filter(horario_id=horario_id)

        total = queryset.count()
        presentes = queryset.filter(presente=True).count()
        ausentes = total - presentes
        porcentaje = (presentes / total * 100) if total > 0 else 0

        return Response({
            'total': total,
            'presentes': presentes,
            'ausentes': ausentes,
            'porcentaje': round(porcentaje, 1),
        })

    @action(detail=False, methods=['get'])
    def por_club_fecha(self, request):
        club_ids_param = request.query_params.get('club_id')
        fecha_desde = request.query_params.get('fecha_desde')
        fecha_hasta = request.query_params.get('fecha_hasta')
        horario_id = request.query_params.get('horario')

        if not club_ids_param:
            raise ValidationError({'club_id': 'Este parámetro es requerido'})

        club_ids = [int(cid.strip()) for cid in club_ids_param.split(',') if cid.strip().isdigit()]

        from collections import OrderedDict

        deportistas_ids = list(
            Deportista.objects.filter(club_id__in=club_ids, activo=True).values_list('id', flat=True)
        )

        queryset = Asistencia.objects.filter(deportista_id__in=deportistas_ids)

        if fecha_desde:
            queryset = queryset.filter(fecha__gte=fecha_desde)
        if fecha_hasta:
            queryset = queryset.filter(fecha__lte=fecha_hasta)
        if horario_id and horario_id.isdigit():
            queryset = queryset.filter(horario_id=horario_id)

        registros_por_fecha = OrderedDict()
        for a in queryset.select_related('deportista__persona', 'horario').order_by('-fecha', 'horario__hora', 'deportista__persona__apellido'):
            fecha_str = str(a.fecha)
            clave = f"{fecha_str}|{a.horario_id}"
            if clave not in registros_por_fecha:
                registros_por_fecha[clave] = {
                    'fecha': fecha_str,
                    'horario': a.horario_id,
                    'horario_nombre': str(a.horario),
                    'total': 0,
                    'presentes': 0,
                    'ausentes': 0,
                    'porcentaje': 0,
                    'detalles': [],
                }
            entry = registros_por_fecha[clave]
            entry['total'] += 1
            if a.presente:
                entry['presentes'] += 1
            else:
                entry['ausentes'] += 1
            entry['detalles'].append({
                'deportista_id': a.deportista_id,
                'nombre': f"{a.deportista.persona.nombre} {a.deportista.persona.apellido}",
                'presente': a.presente,
                'horario': a.horario_id,
                'horario_nombre': str(a.horario),
                'observaciones': a.observaciones,
                'fecha_registro': a.fecha_registro.isoformat() if a.fecha_registro else None,
            })

        for entry in registros_por_fecha.values():
            if entry['total'] > 0:
                entry['porcentaje'] = round(entry['presentes'] / entry['total'] * 100, 1)

        return Response(list(registros_por_fecha.values()))

    @action(detail=False, methods=['get'])
    def resumen_semanal(self, request):
        from django.db.models import Count, Q

        today = timezone.localdate()
        inicio_semana = today - timedelta(days=today.weekday())
        fin_semana = inicio_semana + timedelta(days=6)

        semana_filter = Q(
            deportistas__asistencias__fecha__gte=inicio_semana,
            deportistas__asistencias__fecha__lte=fin_semana,
        )
        presente_filter = Q(deportistas__asistencias__presente=True)

        stats = Club.objects.filter(activo=True).annotate(
            total_registros=Count('deportistas__asistencias', filter=semana_filter),
            presentes=Count('deportistas__asistencias', filter=semana_filter & presente_filter),
        ).values('id', 'nombre', 'total_registros', 'presentes')

        clubes_stats = []
        total_registros = 0
        total_presentes = 0
        for s in stats:
            total_registros += s['total_registros']
            total_presentes += s['presentes']
            porcentaje = (s['presentes'] / s['total_registros'] * 100) if s['total_registros'] > 0 else 0
            clubes_stats.append({
                'club_id': s['id'],
                'club_nombre': s['nombre'],
                'total_registros': s['total_registros'],
                'presentes': s['presentes'],
                'porcentaje': round(porcentaje, 1),
            })

        clubes_stats.sort(key=lambda x: x['porcentaje'], reverse=True)
        porcentaje_semanal = (total_presentes / total_registros * 100) if total_registros > 0 else 0

        return Response({
            'semana_inicio': str(inicio_semana),
            'semana_fin': str(fin_semana),
            'total_registros': total_registros,
            'total_presentes': total_presentes,
            'porcentaje_semanal': round(porcentaje_semanal, 1),
            'clubes': clubes_stats,
        })


# =====================================================
# VIEWS: SOCIOS
# =====================================================

class SocioViewSet(viewsets.ModelViewSet):
    queryset = Socio.objects.all()
    permission_classes = [IsAuthenticated]

    def get_serializer_class(self):
        if self.action in ['create', 'update', 'partial_update']:
            return SocioCreateSerializer
        return SocioSerializer

    def get_permissions(self):
        if self.action in ['destroy']:
            return [IsAdminUser()]
        return [IsAuthenticated()]

    def get_queryset(self):
        from django.db.models import Prefetch
        queryset = Socio.objects.prefetch_related(
            Prefetch(
                'pertenencias',
                queryset=PertenenciaSocioClub.objects.select_related('club').filter(estado='ACTIVO'),
                to_attr='_prefetched_clubes_activos',
            ),
            Prefetch(
                'pertenencias__deportistas_asociados',
                queryset=SocioDeportista.objects.filter(activo=True).select_related('deportista'),
            ),
        )

        activo = self.request.query_params.get('activo')
        if activo == 'true':
            queryset = queryset.filter(estado='ACTIVO')
        elif activo == 'false':
            queryset = queryset.exclude(estado='ACTIVO')

        buscar = self.request.query_params.get('buscar')
        if buscar:
            from django.db.models import Q
            queryset = queryset.filter(
                Q(persona__nombre__icontains=buscar) |
                Q(persona__apellido__icontains=buscar) |
                Q(persona__cedula__icontains=buscar)
            )

        club_id = self.request.query_params.get('club_id')
        if club_id:
            queryset = queryset.filter(pertenencias__club_id=club_id, pertenencias__estado='ACTIVO')

        return queryset.distinct()

    @action(detail=True, methods=['get'])
    def deportistas(self, request, pk=None):
        socio = self.get_object()
        vinculos = SocioDeportista.objects.filter(
            socio__socio=socio, activo=True
        ).select_related('deportista')
        data = [
            {
                'id': v.deportista.id,
                'nombre': v.deportista.persona.nombre,
                'apellido': v.deportista.persona.apellido,
                'tipo_responsabilidad': v.tipo_responsabilidad,
                'es_principal': v.es_responsable_principal,
            }
            for v in vinculos
        ]
        return Response(data)

    @action(detail=True, methods=['patch'])
    def desactivar(self, request, pk=None):
        socio = self.get_object()
        socio.estado = 'INACTIVO'
        socio.motivo_retiro = request.data.get('motivo', '')
        socio.save()
        logger.info(
            'Socio desactivado: %s motivo="%s" por %s',
            socio, socio.motivo_retiro, request.user
        )
        serializer = SocioSerializer(socio)
        return Response(serializer.data)

    @action(detail=True, methods=['post'], url_path='vincular-deportista')
    def vincular_deportista(self, request, pk=None):
        socio = self.get_object()
        deportista_id = request.data.get('deportista_id')
        tipo_responsabilidad = request.data.get('tipo_responsabilidad', 'PROPIO')
        confirmar_reasignacion = request.data.get('confirmar_reasignacion', False)

        if not deportista_id:
            raise ValidationError({'deportista_id': 'Este campo es requerido'})

        try:
            deportista = Deportista.objects.get(pk=deportista_id, activo=True)
        except Deportista.DoesNotExist:
            raise NotFound('Deportista no encontrado o inactivo')

        if socio.estado != 'ACTIVO':
            raise ValidationError({'socio_id': 'El socio debe estar activo'})

        pertenencia = PertenenciaSocioClub.objects.filter(
            socio=socio, estado='ACTIVO'
        ).first()
        if not pertenencia:
            raise ValidationError({'socio_id': 'El socio debe estar asociado a un club primero'})

        vinculo_actual = SocioDeportista.objects.filter(
            deportista=deportista, activo=True
        ).select_related('socio__socio__persona').first()

        if vinculo_actual and vinculo_actual.socio.socio.id != socio.id:
            if not confirmar_reasignacion:
                return Response({
                    'requiere_confirmacion': True,
                    'deportista': {
                        'id': deportista.id,
                        'nombre': deportista.persona.nombre,
                        'apellido': deportista.persona.apellido,
                    },
                    'socio_actual': {
                        'id': vinculo_actual.socio.socio.id,
                        'nombre': vinculo_actual.socio.socio.persona.nombre,
                        'apellido': vinculo_actual.socio.socio.persona.apellido,
                    },
                    'socio_destino': {
                        'id': socio.id,
                        'nombre': socio.persona.nombre,
                        'apellido': socio.persona.apellido,
                    },
                }, status=status.HTTP_409_CONFLICT)

        SocioDeportista.objects.filter(
            deportista=deportista, activo=True
        ).update(activo=False)

        vinculo, _ = SocioDeportista.objects.get_or_create(
            socio=pertenencia,
            deportista=deportista,
            defaults={
                'tipo_responsabilidad': tipo_responsabilidad,
                'es_responsable_principal': True,
            },
        )
        vinculo.activo = True
        vinculo.tipo_responsabilidad = tipo_responsabilidad
        vinculo.save()

        logger.info(
            'Deportista %s vinculado a socio %s por %s',
            deportista, socio, request.user
        )

        vinculos = SocioDeportista.objects.filter(
            socio__socio=socio, activo=True
        ).select_related('deportista__persona')
        data = [
            {
                'id': v.deportista.id,
                'nombre': v.deportista.persona.nombre,
                'apellido': v.deportista.persona.apellido,
                'tipo_responsabilidad': v.tipo_responsabilidad,
                'es_principal': v.es_responsable_principal,
            }
            for v in vinculos
        ]
        return Response(data, status=status.HTTP_200_OK)


class PertenenciaSocioClubViewSet(viewsets.ModelViewSet):
    queryset = PertenenciaSocioClub.objects.all()
    serializer_class = PertenenciaSocioClubSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        queryset = PertenenciaSocioClub.objects.all()

        socio_id = self.request.query_params.get('socio_id')
        if socio_id:
            queryset = queryset.filter(socio_id=socio_id)

        club_id = self.request.query_params.get('club_id')
        if club_id:
            queryset = queryset.filter(club_id=club_id)

        return queryset


class SocioDeportistaViewSet(viewsets.ModelViewSet):
    queryset = SocioDeportista.objects.all()
    permission_classes = [IsAuthenticated]

    def get_serializer_class(self):
        if self.action in ['create', 'update', 'partial_update']:
            return SocioDeportistaCreateSerializer
        return SocioDeportistaSerializer

    def get_queryset(self):
        queryset = SocioDeportista.objects.select_related(
            'socio__socio', 'deportista'
        ).all()

        socio_id = self.request.query_params.get('socio_id')
        if socio_id:
            queryset = queryset.filter(socio_id=socio_id)

        deportista_id = self.request.query_params.get('deportista_id')
        if deportista_id:
            queryset = queryset.filter(deportista_id=deportista_id)

        return queryset

    @action(detail=False, methods=['get'])
    def por_deportista(self, request):
        deportista_id = request.query_params.get('deportista_id')
        if not deportista_id:
            raise ValidationError({'deportista_id': 'Este parámetro es requerido'})

        vinculos = SocioDeportista.objects.filter(
            deportista_id=deportista_id, activo=True
        ).select_related('socio__socio')
        serializer = SocioDeportistaSerializer(vinculos, many=True)
        return Response(serializer.data)

    @action(detail=False, methods=['get'])
    def por_socio(self, request):
        socio_id = request.query_params.get('socio_id')
        if not socio_id:
            raise ValidationError({'socio_id': 'Este parámetro es requerido'})

        vinculos = SocioDeportista.objects.filter(
            socio_id=socio_id, activo=True
        ).select_related('deportista')
        serializer = SocioDeportistaSerializer(vinculos, many=True)
        return Response(serializer.data)


# =====================================================
# VIEWS: COMPETENCIAS
# =====================================================

class CompetenciaViewSet(viewsets.ModelViewSet):
    queryset = Competencia.objects.all()
    permission_classes = [IsAuthenticated]

    def get_serializer_class(self):
        if self.action in ['create', 'update', 'partial_update']:
            return CompetenciaCreateSerializer
        return CompetenciaSerializer

    def get_permissions(self):
        if self.action in ['destroy']:
            return [IsAdminUser()]
        return [IsAuthenticated()]

    def get_queryset(self):
        queryset = Competencia.objects.all()

        estado = self.request.query_params.get('estado')
        if estado:
            queryset = queryset.filter(estado=estado)

        tipo = self.request.query_params.get('tipo')
        if tipo:
            queryset = queryset.filter(tipo=tipo)

        return queryset

    def perform_create(self, serializer):
        serializer.save(creado_por=self.request.user)

    @action(detail=True, methods=['get'])
    def participaciones(self, request, pk=None):
        competencia = self.get_object()
        participaciones = competencia.participaciones.select_related('deportista').all()
        serializer = ParticipacionCompetenciaSerializer(participaciones, many=True)
        return Response(serializer.data)

    @action(detail=True, methods=['patch'])
    def finalizar(self, request, pk=None):
        competencia = self.get_object()
        competencia.estado = 'FINALIZADA'
        competencia.save()
        logger.info('Competencia finalizada: %s por %s', competencia, request.user)
        serializer = CompetenciaSerializer(competencia)
        return Response(serializer.data)


class ParticipacionCompetenciaViewSet(viewsets.ModelViewSet):
    queryset = ParticipacionCompetencia.objects.all()
    permission_classes = [IsAuthenticated]

    def get_serializer_class(self):
        if self.action in ['create', 'update', 'partial_update']:
            return ParticipacionCompetenciaCreateSerializer
        return ParticipacionCompetenciaSerializer

    def get_queryset(self):
        queryset = ParticipacionCompetencia.objects.select_related(
            'competencia', 'deportista'
        ).all()

        competencia_id = self.request.query_params.get('competencia_id')
        if competencia_id:
            queryset = queryset.filter(competencia_id=competencia_id)

        deportista_id = self.request.query_params.get('deportista_id')
        if deportista_id:
            queryset = queryset.filter(deportista_id=deportista_id)

        return queryset

    def perform_create(self, serializer):
        serializer.save(registrado_por=self.request.user)

    @action(detail=True, methods=['patch'])
    def registrar_resultado(self, request, pk=None):
        participacion = self.get_object()
        participacion.tiempo_segundos = request.data.get('tiempo_segundos')
        participacion.posicion = request.data.get('posicion')
        participacion.completado = request.data.get('completado', True)
        participacion.descalificado = request.data.get('descalificado', False)
        participacion.motivo_descalificacion = request.data.get('motivo_descalificacion', '')
        participacion.save()
        serializer = ParticipacionCompetenciaSerializer(participacion)
        return Response(serializer.data)