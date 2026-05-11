from rest_framework import serializers
from .models import Usuario, Deportista, Tiempo, ConfigPago


class UsuarioSerializer(serializers.ModelSerializer):
    nombre = serializers.CharField(source='first_name', required=False)
    apellido = serializers.CharField(source='last_name', required=False)
    
    class Meta:
        model = Usuario
        fields = ['id', 'email', 'first_name', 'last_name', 'rol', 'fecha_ingreso']
        extra_kwargs = {'password': {'write_only': True}}

    def create(self, validated_data):
        user = Usuario(**validated_data)
        user.set_password(validated_data.get('password', ''))
        user.save()
        return user


class UsuarioCreateSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True)

    class Meta:
        model = Usuario
        fields = ['id', 'email', 'password', 'first_name', 'last_name', 'rol', 'fecha_ingreso']

    def create(self, validated_data):
        user = Usuario(**validated_data)
        user.set_password(validated_data.pop('password'))
        user.save()
        return user


class DeportistaSerializer(serializers.ModelSerializer):
    categoria = serializers.SerializerMethodField()
    tiempo_en_novato = serializers.SerializerMethodField()

    class Meta:
        model = Deportista
        fields = [
            'id', 'nombre', 'apellido', 'fecha_nacimiento', 
            'fecha_inicio_entrenamiento', 'fecha_entrada_novato',
            'es_novato', 'estado_pago', 'ultimo_pago_fecha', 
            'ultimo_pago_monto', 'categoria', 'tiempo_en_novato'
        ]

    def get_categoria(self, obj):
        return obj.get_categoria()

    def get_tiempo_en_novato(self, obj):
        if obj.fecha_entrada_novato:
            from django.utils import timezone
            delta = timezone.now() - obj.fecha_entrada_novato
            dias = delta.days
            meses = dias // 30
            return f"{meses} meses ({dias} días)"
        return None


class DeportistaCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Deportista
        fields = [
            'id', 'nombre', 'apellido', 'fecha_nacimiento'
        ]


class TiempoSerializer(serializers.ModelSerializer):
    nombre_deportista = serializers.SerializerMethodField()
    nombre_usuario = serializers.SerializerMethodField()

    class Meta:
        model = Tiempo
        fields = [
            'id', 'deportista', 'nombre_deportista', 'estilo', 
            'tiempo_segundos', 'fecha_registro', 'usuario', 'nombre_usuario'
        ]

    def get_nombre_deportista(self, obj):
        return f"{obj.Deportista.nombre} {obj.Deportista.apellido}"

    def get_nombre_usuario(self, obj):
        return f"{obj.usuario.first_name} {obj.usuario.last_name}" if obj.usuario else None


class TiempoCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Tiempo
        fields = ['deportista', 'estilo', 'tiempo_segundos']


class ConfigPagoSerializer(serializers.ModelSerializer):
    class Meta:
        model = ConfigPago
        fields = ['id', 'monto_mensual']