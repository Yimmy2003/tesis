from datetime import date, timedelta
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, BasePermission
from rest_framework.pagination import PageNumberPagination
from django.db import transaction
from django.utils import timezone

from .models import (
    Usuario, Deportista, Representante, Tiempo, ConfigPago, PagoHistorial,
    Club, Asistencia, Socio, PertenenciaSocioClub, SocioDeportista,
    Competencia, ParticipacionCompetencia
)
from .serializers import (
    UsuarioSerializer, UsuarioCreateSerializer,
    DeportistaSerializer, DeportistaCreateSerializer,
    RepresentanteCreateSerializer,
    TiempoSerializer, TiempoCreateSerializer,
    ConfigPagoSerializer, PagoHistorialSerializer, PagoHistorialCreateSerializer,
    ClubSerializer, ClubCreateSerializer,
    AsistenciaSerializer, AsistenciaCreateSerializer,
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


class IsAdminUser(BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.rol == 'admin'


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
        today = date.today()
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
                    fecha_nacimiento__gte=fecha_min,
                    fecha_nacimiento__lte=fecha_max,
                )
        
        es_novato = self.request.query_params.get('es_novato')
        if es_novato == 'true':
            queryset = queryset.filter(es_novato=True)
        elif es_novato == 'false':
            queryset = queryset.filter(es_novato=False)

        club = self.request.query_params.get('club')
        if club:
            queryset = queryset.filter(club_id=club)
        
        return queryset.order_by('apellido', 'nombre')

    def perform_update(self, serializer):
        representantes_data = self.request.data.get('representantes')
        deportista = serializer.save()
        if representantes_data is not None:
            with transaction.atomic():
                Representante.objects.filter(deportista=deportista).delete()
                for rep_data in representantes_data:
                    Representante.objects.create(deportista=deportista, **rep_data)

    @action(detail=True, methods=['patch'])
    def toggle_activo(self, request, pk=None):
        deportista = self.get_object()
        nuevo_estado = not deportista.activo
        Deportista.objects.filter(pk=pk).update(activo=nuevo_estado)
        deportista.refresh_from_db()
        serializer = self.get_serializer(deportista)
        return Response(serializer.data)

    @action(detail=True, methods=['patch'])
    def novato(self, request, pk=None):
        deportista = self.get_object()
        action_type = request.data.get('action')
        
        if action_type == 'asignar':
            Deportista.objects.filter(pk=pk).update(
                es_novato=True,
                fecha_entrada_novato=timezone.now()
            )
        elif action_type == 'quitar':
            Deportista.objects.filter(pk=pk).update(
                es_novato=False,
                fecha_entrada_novato=None
            )
        
        Deportista.refresh_from_db(deportista)
        serializer = self.get_serializer(deportista)
        return Response(serializer.data)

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
            return Response({'error': 'No autorizado'}, status=status.HTTP_403_FORBIDDEN)
        
        novatos = Deportista.objects.filter(es_novato=True)
        
        config = ConfigPago.objects.first()
        monto = config.monto_mensual if config else 0
        
        data = []
        for n in novatos:
            data.append({
                'id': n.id,
                'nombre': f"{n.nombre} {n.apellido}",
                'fecha_entrada_novato': n.fecha_entrada_novato,
                'tiempo_en_novato': self.get_tiempo_en_novato(n),
                'ultimo_pago_fecha': n.ultimo_pago_fecha,
                'ultimo_pago_monto': n.ultimo_pago_monto,
                'estado_pago': n.estado_pago,
                'monto_actual': monto
            })
        
        return Response(data)

    @action(detail=True, methods=['post'])
    def pagar(self, request, pk=None):
        # Validar monto
        monto_raw = request.data.get('monto')
        if monto_raw is None:
            return Response(
                {'error': 'El campo "monto" es requerido'},
                status=status.HTTP_400_BAD_REQUEST
            )
        try:
            monto = float(monto_raw)
        except (TypeError, ValueError):
            return Response(
                {'error': f'El monto debe ser un número, se recibió: {monto_raw!r}'},
                status=status.HTTP_400_BAD_REQUEST
            )
        if monto <= 0:
            return Response(
                {'error': f'El monto debe ser mayor a 0, se recibió: {monto}'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Verificar que el deportista existe
        try:
            deportista = Deportista.objects.get(pk=pk)
        except Deportista.DoesNotExist:
            return Response(
                {'error': 'Deportista no encontrado'},
                status=status.HTTP_404_NOT_FOUND
            )

        # Ambas operaciones juntas o ninguna
        with transaction.atomic():
            Deportista.objects.filter(pk=pk).update(
                estado_pago=True,
                ultimo_pago_fecha=timezone.now(),
                ultimo_pago_monto=monto
            )
            PagoHistorial.objects.create(
                Deportista_id=pk,
                monto=monto,
                metodo_pago=request.data.get('metodo_pago', 'efectivo'),
                usuario=request.user,
                notas=request.data.get('notas', ''),
                numero_comprobante=request.data.get('numero_comprobante', ''),
                comprobante_imagen=request.data.get('comprobante_imagen')
            )
        return Response({'success': True})

    def get_tiempo_en_novato(self, obj):
        if obj.fecha_entrada_novato:
            delta = timezone.now() - obj.fecha_entrada_novato
            dias = delta.days
            meses = dias // 30
            return f"{meses} meses ({dias} días)"
        return None

    @action(detail=False, methods=['get'], url_path='pagos_novatos_basico')
    def pagos_novatos_basico(self, request):
        if request.user.rol != 'admin':
            return Response({'error': 'No autorizado'}, status=status.HTTP_403_FORBIDDEN)

        novatos = Deportista.objects.filter(es_novato=True)
        
        data = []
        for n in novatos:
            data.append({
                'id': n.id,
                'nombre': f"{n.nombre} {n.apellido}",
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
        deportistas_id = request.query_params.get('deportista_id')
        if not deportistas_id:
            return Response({'error': 'deportista_id requerido'}, status=status.HTTP_400_BAD_REQUEST)
        
        tiempos = Tiempo.objects.filter(Deportista_id=deportistas_id).order_by('-fecha_registro')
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
        obj, _ = ConfigPago.objects.get_or_create(id=1)
        return obj

    def list(self, request):
        config = self.get_object()
        serializer = self.get_serializer(config)
        return Response(serializer.data)

    def create(self, request):
        config = self.get_object()
        serializer = self.get_serializer(config, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)

    def update(self, request, pk=None):
        config = self.get_object()
        serializer = self.get_serializer(config, data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)

    def partial_update(self, request, pk=None):
        config = self.get_object()
        serializer = self.get_serializer(config, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)

    @action(detail=False, methods=['get', 'patch', 'put'])
    def config(self, request):
        config, _ = ConfigPago.objects.get_or_create(id=1)
        
        if request.method in ['PATCH', 'PUT']:
            serializer = ConfigPagoSerializer(config, data=request.data, partial=request.method == 'PATCH')
            serializer.is_valid(raise_exception=True)
            serializer.save()
            return Response(serializer.data)
        
        serializer = ConfigPagoSerializer(config)
        return Response(serializer.data)


class PagoHistorialViewSet(viewsets.ModelViewSet):
    queryset = PagoHistorial.objects.select_related('Deportista', 'usuario').all()
    permission_classes = [IsAuthenticated]

    def get_serializer_class(self):
        if self.action == 'create':
            return PagoHistorialCreateSerializer
        return PagoHistorialSerializer

    def get_permissions(self):
        if self.action in ['destroy']:
            return [IsAdminUser()]
        return [IsAuthenticated()]

    def perform_create(self, serializer):
        serializer.save(usuario=self.request.user)

    @action(detail=False, methods=['get'])
    def por_deportista(self, request):
        deportista_id = request.query_params.get('deportista_id')
        if not deportista_id:
            return Response({'error': 'deportista_id requerido'}, status=status.HTTP_400_BAD_REQUEST)
        pagos = PagoHistorial.objects.filter(Deportista_id=deportista_id).order_by('-fecha_pago')
        serializer = PagoHistorialSerializer(pagos, many=True)
        return Response(serializer.data)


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
        queryset = Asistencia.objects.select_related('deportista', 'registrado_por').all()

        fecha = self.request.query_params.get('fecha')
        if fecha:
            queryset = queryset.filter(fecha=fecha)

        deportista_id = self.request.query_params.get('deportista_id')
        if deportista_id:
            queryset = queryset.filter(deportista_id=deportista_id)

        sesion = self.request.query_params.get('sesion')
        if sesion:
            queryset = queryset.filter(sesion=sesion)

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
        fecha = request.data.get('fecha')
        sesion = request.data.get('sesion', 'unic')
        registros = request.data.get('registros', [])

        if not fecha:
            return Response({'error': 'fecha es requerida'}, status=status.HTTP_400_BAD_REQUEST)

        from django.utils.dateparse import parse_date
        parsed_fecha = parse_date(fecha)
        if not parsed_fecha:
            return Response({'error': 'formato de fecha invalido'}, status=status.HTTP_400_BAD_REQUEST)

        creados = 0
        for reg in registros:
            deportista_id = reg.get('deportista')
            presente = reg.get('presente', False)
            observaciones = reg.get('observaciones', '')

            if not deportista_id:
                continue

            obj, _ = Asistencia.objects.update_or_create(
                deportista_id=deportista_id,
                fecha=parsed_fecha,
                sesion=sesion,
                defaults={
                    'presente': presente,
                    'observaciones': observaciones,
                    'registrado_por': request.user,
                }
            )
            creados += 1

        return Response({'success': True, 'registros_creados': creados})

    @action(detail=False, methods=['get'])
    def estadisticas(self, request):
        deportista_id = request.query_params.get('deportista_id')
        if not deportista_id:
            return Response({'error': 'deportista_id requerido'}, status=status.HTTP_400_BAD_REQUEST)

        sesion = request.query_params.get('sesion')
        queryset = Asistencia.objects.filter(deportista_id=deportista_id)
        if sesion:
            queryset = queryset.filter(sesion=sesion)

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
        sesion = request.query_params.get('sesion')

        if not club_ids_param:
            return Response({'error': 'club_id requerido'}, status=status.HTTP_400_BAD_REQUEST)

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
        if sesion:
            queryset = queryset.filter(sesion=sesion)

        registros_por_fecha = OrderedDict()
        for a in queryset.select_related('deportista').order_by('-fecha', 'deportista__apellido'):
            fecha_str = str(a.fecha)
            if fecha_str not in registros_por_fecha:
                registros_por_fecha[fecha_str] = {
                    'fecha': fecha_str,
                    'total': 0,
                    'presentes': 0,
                    'ausentes': 0,
                    'porcentaje': 0,
                    'detalles': [],
                }
            entry = registros_por_fecha[fecha_str]
            entry['total'] += 1
            if a.presente:
                entry['presentes'] += 1
            else:
                entry['ausentes'] += 1
            entry['detalles'].append({
                'deportista_id': a.deportista_id,
                'nombre': f"{a.deportista.nombre} {a.deportista.apellido}",
                'presente': a.presente,
                'sesion': a.sesion,
                'observaciones': a.observaciones,
                'fecha_registro': a.fecha_registro.isoformat() if a.fecha_registro else None,
            })

        for entry in registros_por_fecha.values():
            if entry['total'] > 0:
                entry['porcentaje'] = round(entry['presentes'] / entry['total'] * 100, 1)

        return Response(list(registros_por_fecha.values()))

    @action(detail=False, methods=['get'])
    def resumen_semanal(self, request):
        from datetime import date, timedelta
        from django.db.models import Count, Q

        today = date.today()
        inicio_semana = today - timedelta(days=today.weekday())
        fin_semana = inicio_semana + timedelta(days=6)

        total_registros = Asistencia.objects.filter(
            fecha__gte=inicio_semana,
            fecha__lte=fin_semana,
        ).count()

        total_presentes = Asistencia.objects.filter(
            fecha__gte=inicio_semana,
            fecha__lte=fin_semana,
            presente=True,
        ).count()

        porcentaje_semanal = (total_presentes / total_registros * 100) if total_registros > 0 else 0

        clubes = Club.objects.filter(activo=True)
        clubes_stats = []
        for club in clubes:
            deportistas_ids = list(
                Deportista.objects.filter(club=club, activo=True).values_list('id', flat=True)
            )
            if not deportistas_ids:
                continue
            total = Asistencia.objects.filter(
                deportista_id__in=deportistas_ids,
                fecha__gte=inicio_semana,
                fecha__lte=fin_semana,
            ).count()
            presentes = Asistencia.objects.filter(
                deportista_id__in=deportistas_ids,
                fecha__gte=inicio_semana,
                fecha__lte=fin_semana,
                presente=True,
            ).count()
            porcentaje = (presentes / total * 100) if total > 0 else 0
            clubes_stats.append({
                'club_id': club.id,
                'club_nombre': club.nombre,
                'total_registros': total,
                'presentes': presentes,
                'porcentaje': round(porcentaje, 1),
            })

        clubes_stats.sort(key=lambda x: x['porcentaje'], reverse=True)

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
        queryset = Socio.objects.all()

        activo = self.request.query_params.get('activo')
        if activo == 'true':
            queryset = queryset.filter(estado='ACTIVO')
        elif activo == 'false':
            queryset = queryset.exclude(estado='ACTIVO')

        buscar = self.request.query_params.get('buscar')
        if buscar:
            from django.db.models import Q
            queryset = queryset.filter(
                Q(nombre__icontains=buscar) |
                Q(apellido__icontains=buscar) |
                Q(numero_documento__icontains=buscar)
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
                'nombre': v.deportista.nombre,
                'apellido': v.deportista.apellido,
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
        serializer = SocioSerializer(socio)
        return Response(serializer.data)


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
            return Response({'error': 'deportista_id requerido'}, status=status.HTTP_400_BAD_REQUEST)

        vinculos = SocioDeportista.objects.filter(
            deportista_id=deportista_id, activo=True
        ).select_related('socio__socio')
        serializer = SocioDeportistaSerializer(vinculos, many=True)
        return Response(serializer.data)

    @action(detail=False, methods=['get'])
    def por_socio(self, request):
        socio_id = request.query_params.get('socio_id')
        if not socio_id:
            return Response({'error': 'socio_id requerido'}, status=status.HTTP_400_BAD_REQUEST)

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