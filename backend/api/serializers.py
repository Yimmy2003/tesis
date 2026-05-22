from rest_framework import serializers
from django.utils import timezone
from .models import Usuario, Deportista, Tiempo, ConfigPago, PagoHistorial


class UsuarioSerializer(serializers.ModelSerializer):
    nombre = serializers.CharField(source='first_name', required=False)
    apellido = serializers.CharField(source='last_name', required=False)
    password = serializers.CharField(write_only=True, required=False)
    
    class Meta:
        model = Usuario
        fields = ['id', 'email', 'password', 'first_name', 'last_name', 'nombre', 'apellido', 'rol', 'fecha_ingreso']

    def create(self, validated_data):
        password = validated_data.pop('password', None)
        user = Usuario(**validated_data)
        if password:
            user.set_password(password)
        user.save()
        return user

    def update(self, instance, validated_data):
        password = validated_data.pop('password', None)
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        if password:
            instance.set_password(password)
        instance.save()
        return instance


class UsuarioCreateSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)

    class Meta:
        model = Usuario
        fields = ['id', 'email', 'password', 'first_name', 'last_name', 'rol', 'fecha_ingreso']

    def validate_email(self, value):
        if Usuario.objects.filter(email=value).exists():
            if self.instance is None or self.instance.email != value:
                raise serializers.ValidationError("Este email ya está registrado")
        return value.lower()

    def validate_password(self, value):
        if len(value) < 8:
            raise serializers.ValidationError("La contraseña debe tener al menos 8 caracteres")
        return value

    def create(self, validated_data):
        email = validated_data.get('email', '')
        if not validated_data.get('username'):
            base_username = email.split('@')[0] if '@' in email else email
            username = base_username
            counter = 1
            while Usuario.objects.filter(username=username).exists():
                username = f"{base_username}{counter}"
                counter += 1
            validated_data['username'] = username
        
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
            'ultimo_pago_monto', 'categoria', 'tiempo_en_novato', 'activo'
        ]

    def get_categoria(self, obj):
        return obj.get_categoria()

    def get_tiempo_en_novato(self, obj):
        if obj.fecha_entrada_novato:
            delta = timezone.now() - obj.fecha_entrada_novato
            dias = delta.days
            meses = dias // 30
            return f"{meses} meses ({dias} días)"
        return None


class DeportistaCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Deportista
        fields = [
            'id', 'nombre', 'apellido', 'fecha_nacimiento', 'activo'
        ]

    def validate_fecha_nacimiento(self, value):
        if value > timezone.now().date():
            raise serializers.ValidationError("La fecha de nacimiento no puede ser futura")
        min_date = timezone.now().date().replace(year=timezone.now().year - 100)
        if value < min_date:
            raise serializers.ValidationError("La fecha de nacimiento parece ser inválida")
        return value

    def validate_nombre(self, value):
        if len(value.strip()) < 2:
            raise serializers.ValidationError("El nombre debe tener al menos 2 caracteres")
        return value.strip()

    def validate_apellido(self, value):
        if len(value.strip()) < 2:
            raise serializers.ValidationError("El apellido debe tener al menos 2 caracteres")
        return value.strip()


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

    def validate_tiempo_segundos(self, value):
        if value <= 0:
            raise serializers.ValidationError("El tiempo debe ser mayor a 0")
        if value > 7200:
            raise serializers.ValidationError("El tiempo no puede exceder 2 horas (7200 segundos)")
        return value


class ConfigPagoSerializer(serializers.ModelSerializer):
    class Meta:
        model = ConfigPago
        fields = ['id', 'monto_mensual']

    def validate_monto_mensual(self, value):
        if value < 0:
            raise serializers.ValidationError("El monto no puede ser negativo")
        return value


class PagoHistorialSerializer(serializers.ModelSerializer):
    nombre_deportista = serializers.CharField(source='Deportista.__str__', read_only=True)
    nombre_usuario = serializers.SerializerMethodField()

    class Meta:
        model = PagoHistorial
        fields = ['id', 'Deportista', 'nombre_deportista', 'monto', 'fecha_pago', 'metodo_pago', 'usuario', 'nombre_usuario', 'notas', 'numero_comprobante', 'comprobante_imagen']

    def get_nombre_usuario(self, obj):
        return f"{obj.usuario.first_name} {obj.usuario.last_name}" if obj.usuario else None


class PagoHistorialCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = PagoHistorial
        fields = ['Deportista', 'monto', 'metodo_pago', 'notas', 'numero_comprobante', 'comprobante_imagen']

    def validate_monto(self, value):
        if value <= 0:
            raise serializers.ValidationError("El monto debe ser mayor a 0")
        return value