from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, BasePermission
from rest_framework.pagination import PageNumberPagination
from django.utils import timezone

from .models import Usuario, Deportista, Tiempo, ConfigPago, PagoHistorial
from .serializers import (
    UsuarioSerializer, UsuarioCreateSerializer,
    DeportistaSerializer, DeportistaCreateSerializer,
    TiempoSerializer, TiempoCreateSerializer,
    ConfigPagoSerializer, PagoHistorialSerializer, PagoHistorialCreateSerializer
)


class DeportistaPagination(PageNumberPagination):
    page_size = 20
    page_size_query_param = 'page_size'
    max_page_size = 100


class IsAdminUser(BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.rol == 'admin'


class IsProfesorOrAdmin(IsAuthenticated):
    def has_object_permission(self, request, view, obj):
        return True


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
        queryset = Deportista.objects.all()
        
        activo = self.request.query_params.get('activo')
        if activo == 'true':
            queryset = queryset.filter(activo=True)
        elif activo == 'false':
            queryset = queryset.filter(activo=False)
        
        categoria = self.request.query_params.get('categoria')
        if categoria:
            queryset = [d for d in queryset if d.get_categoria() == categoria]
        
        es_novato = self.request.query_params.get('es_novato')
        if es_novato == 'true':
            queryset = queryset.filter(es_novato=True)
        elif es_novato == 'false':
            queryset = queryset.filter(es_novato=False)
        
        return queryset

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
        Deportista.objects.filter(pk=pk).update(
            estado_pago=True,
            ultimo_pago_fecha=timezone.now(),
            ultimo_pago_monto=request.data.get('monto', 0)
        )
        PagoHistorial.objects.create(
            Deportista_id=pk,
            monto=request.data.get('monto', 0),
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
    queryset = Tiempo.objects.all()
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
    queryset = PagoHistorial.objects.all()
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