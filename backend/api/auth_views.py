import logging

from rest_framework import serializers
from django.contrib.auth import authenticate
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework import status
from rest_framework.response import Response
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny

from .models import Usuario

logger = logging.getLogger(__name__)

try:
    from django_ratelimit.decorators import ratelimit
    from django_ratelimit import ALL
    def rate_limit(view):
        return ratelimit(key='ip', rate='10/m', method=ALL, block=True)(view)
except ImportError:
    def rate_limit(view):
        return view


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)


@rate_limit
@api_view(['POST'])
@permission_classes([AllowAny])
def login_view(request):
    serializer = LoginSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    
    email = serializer.validated_data['email'].strip()
    password = serializer.validated_data['password']
    
    user = Usuario.objects.filter(email__iexact=email).order_by('pk').first()
    if user is None:
        logger.warning('Login fallido: email=%s motivo=usuario_no_existe', email)
        return Response({'error': 'Credenciales inválidas'}, status=status.HTTP_401_UNAUTHORIZED)
    
    if not user.check_password(password):
        logger.warning('Login fallido: email=%s motivo=credenciales_invalidas', email)
        return Response({'error': 'Credenciales inválidas'}, status=status.HTTP_401_UNAUTHORIZED)
    
    if not user.is_active:
        logger.warning('Login fallido: email=%s motivo=usuario_inactivo', email)
        return Response({'error': 'Usuario desactivado'}, status=status.HTTP_401_UNAUTHORIZED)
    
    refresh = RefreshToken.for_user(user)
    
    return Response({
        'access': str(refresh.access_token),
        'refresh': str(refresh),
        'user': {
            'id': user.id,
            'email': user.email,
            'nombre': user.first_name,
            'apellido': user.last_name,
            'rol': user.rol
        }
    })


@api_view(['POST'])
def logout_view(request):
    try:
        refresh = RefreshToken(request.data.get('refresh'))
        refresh.blacklist()
    except Exception:
        pass
    return Response({'success': True})