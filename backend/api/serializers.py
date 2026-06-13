from rest_framework import serializers
from django.utils import timezone
from .models import Usuario, Deportista, Representante, Tiempo, ConfigPago, PagoHistorial, Club, Asistencia


class ClubSerializer(serializers.ModelSerializer):
    deportistas_count = serializers.SerializerMethodField()
    logo_url = serializers.SerializerMethodField()

    class Meta:
        model = Club
        fields = ['id', 'nombre', 'logo', 'logo_url', 'descripcion', 'direccion', 'telefono', 'email', 'activo', 'fecha_creacion', 'deportistas_count']

    def get_deportistas_count(self, obj):
        return obj.deportistas.filter(activo=True).count()

    def get_logo_url(self, obj):
        if obj.logo:
            request = self.context.get('request')
            if request:
                return request.build_absolute_uri(obj.logo.url)
            return obj.logo.url
        return None


class ClubCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Club
        fields = ['id', 'nombre', 'logo', 'descripcion', 'direccion', 'telefono', 'email', 'activo']

    def validate_nombre(self, value):
        if len(value.strip()) < 2:
            raise serializers.ValidationError("El nombre debe tener al menos 2 caracteres")
        if Club.objects.filter(nombre__iexact=value.strip()).exclude(pk=getattr(self, 'instance', None) and self.instance.pk).exists():
            raise serializers.ValidationError("Ya existe un club con este nombre")
        return value.strip()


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


class RepresentanteSerializer(serializers.ModelSerializer):
    class Meta:
        model = Representante
        fields = ['id', 'tipo', 'nombre', 'apellido', 'telefono', 'email', 'relacion', 'es_principal']


class RepresentanteCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Representante
        fields = ['tipo', 'nombre', 'apellido', 'telefono', 'email', 'relacion', 'es_principal']

    def validate_nombre(self, value):
        if len(value.strip()) < 2:
            raise serializers.ValidationError("El nombre debe tener al menos 2 caracteres")
        return value.strip()

    def validate_apellido(self, value):
        if len(value.strip()) < 2:
            raise serializers.ValidationError("El apellido debe tener al menos 2 caracteres")
        return value.strip()

    def validate_telefono(self, value):
        if len(value.strip()) < 6:
            raise serializers.ValidationError("El teléfono debe tener al menos 6 caracteres")
        return value.strip()

    def validate_relacion(self, value):
        if len(value.strip()) < 2:
            raise serializers.ValidationError("La relación/parentesco es requerida")
        return value.strip()


class DeportistaSerializer(serializers.ModelSerializer):
    categoria = serializers.SerializerMethodField()
    tiempo_en_novato = serializers.SerializerMethodField()
    representantes = RepresentanteSerializer(many=True, read_only=True)
    club_info = serializers.SerializerMethodField()
    foto_url = serializers.SerializerMethodField()
    ultima_asistencia = serializers.SerializerMethodField()

    class Meta:
        model = Deportista
        fields = [
            'id', 'nombre', 'apellido', 'fecha_nacimiento', 
            'fecha_inicio_entrenamiento', 'fecha_entrada_novato',
            'es_novato', 'estado_pago', 'ultimo_pago_fecha', 
            'ultimo_pago_monto', 'categoria', 'tiempo_en_novato', 'activo',
            'direccion', 'tipo_sangre', 'email_contacto', 'telefono', 'foto', 'foto_url',
            'observaciones_medicas', 'representantes', 'club', 'club_info', 'ultima_asistencia'
        ]

    def get_foto_url(self, obj):
        if obj.foto:
            request = self.context.get('request')
            if request:
                return request.build_absolute_uri(obj.foto.url)
            return obj.foto.url
        return None

    def get_ultima_asistencia(self, obj):
        ultima = Asistencia.objects.filter(deportista=obj).order_by('-fecha').first()
        if ultima:
            return {
                'fecha': str(ultima.fecha),
                'presente': ultima.presente,
            }
        return None

    def get_club_info(self, obj):
        if obj.club:
            request = self.context.get('request')
            logo_url = None
            if obj.club.logo:
                logo_url = request.build_absolute_uri(obj.club.logo.url) if request else obj.club.logo.url
            return {
                'id': obj.club.id,
                'nombre': obj.club.nombre,
                'logo_url': logo_url,
            }
        return None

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
    representantes = RepresentanteCreateSerializer(many=True, required=False)

    class Meta:
        model = Deportista
        fields = [
            'id', 'nombre', 'apellido', 'fecha_nacimiento', 'activo',
            'direccion', 'tipo_sangre', 'email_contacto', 'telefono', 'foto',
            'observaciones_medicas', 'representantes', 'club'
        ]

    def validate_club(self, value):
        if value is not None and not Club.objects.filter(pk=value.pk, activo=True).exists():
            raise serializers.ValidationError("El club seleccionado no está disponible")
        return value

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

    def validate_representantes(self, value):
        if len(value) < 1:
            raise serializers.ValidationError("Debe agregar al menos un representante/contacto de emergencia")
        if len(value) > 2:
            raise serializers.ValidationError("No se pueden agregar más de 2 representantes/contactos")
        return value

    def create(self, validated_data):
        representantes_data = validated_data.pop('representantes', [])
        deportista = Deportista.objects.create(**validated_data)
        for rep_data in representantes_data:
            Representante.objects.create(deportista=deportista, **rep_data)
        return deportista


class TiempoSerializer(serializers.ModelSerializer):
    nombre_deportista = serializers.SerializerMethodField()
    nombre_usuario = serializers.SerializerMethodField()

    class Meta:
        model = Tiempo
        fields = [
            'id', 'Deportista', 'nombre_deportista', 'estilo', 'distancia',
            'tiempo_segundos', 'fecha_registro', 'usuario', 'nombre_usuario'
        ]

    def get_nombre_deportista(self, obj):
        return f"{obj.Deportista.nombre} {obj.Deportista.apellido}"

    def get_nombre_usuario(self, obj):
        return f"{obj.usuario.first_name} {obj.usuario.last_name}" if obj.usuario else None


class TiempoCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Tiempo
        fields = ['Deportista', 'estilo', 'distancia', 'tiempo_segundos']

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


class AsistenciaSerializer(serializers.ModelSerializer):
    nombre_deportista = serializers.SerializerMethodField()
    nombre_registrado_por = serializers.SerializerMethodField()

    class Meta:
        model = Asistencia
        fields = ['id', 'deportista', 'nombre_deportista', 'fecha', 'sesion', 'presente', 'observaciones', 'registrado_por', 'nombre_registrado_por', 'fecha_registro']

    def get_nombre_deportista(self, obj):
        return f"{obj.deportista.nombre} {obj.deportista.apellido}"

    def get_nombre_registrado_por(self, obj):
        if obj.registrado_por:
            return f"{obj.registrado_por.first_name} {obj.registrado_por.last_name}".strip() or obj.registrado_por.email
        return None


class AsistenciaCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Asistencia
        fields = ['deportista', 'fecha', 'sesion', 'presente', 'observaciones']

    def validate_fecha(self, value):
        from datetime import date
        if value > date.today():
            raise serializers.ValidationError("No se puede registrar asistencia en el futuro")
        return value