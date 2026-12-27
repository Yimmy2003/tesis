import json
from datetime import timedelta
from decimal import Decimal

from django.db import transaction
from rest_framework import serializers
from django.urls import reverse
from django.utils import timezone
from .models import (
    Usuario, Persona, Deportista, Representante, Tiempo, Tarifa, PagoHistorial,
    Club, Asistencia, Horario, Socio, PertenenciaSocioClub, SocioDeportista,
    Competencia, ParticipacionCompetencia, CartaJustificacion,
    Evento, ParticipacionEvento, GananciaDeportista
)


def _url_endpoint_media(nombre_url, pk):
    return reverse(nombre_url, kwargs={'pk': pk})


class OptionalBooleanField(serializers.BooleanField):
    """BooleanField que, al recibir un formulario multipart, trata un campo
    ausente como "no enviado" en vez de asumir False (default de DRF).
    Así prevalece el default del modelo/serializer."""
    default_empty_html = serializers.empty


class ClubSerializer(serializers.ModelSerializer):
    deportistas_count = serializers.SerializerMethodField()
    logo_url = serializers.SerializerMethodField()

    class Meta:
        model = Club
        fields = ['id', 'nombre', 'logo', 'logo_url', 'descripcion', 'direccion', 'telefono', 'email', 'activo', 'es_liga_cantonal', 'fecha_creacion', 'deportistas_count']

    def get_deportistas_count(self, obj):
        return getattr(obj, '_deportistas_count', obj.deportistas.filter(activo=True).count())

    def get_logo_url(self, obj):
        return obj.logo.url if obj.logo else None


class ClubCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Club
        fields = ['id', 'nombre', 'logo', 'descripcion', 'direccion', 'telefono', 'email', 'activo', 'es_liga_cantonal']

    def validate_nombre(self, value):
        if len(value.strip()) < 2:
            raise serializers.ValidationError("El nombre debe tener al menos 2 caracteres")
        if Club.objects.filter(nombre__iexact=value.strip()).exclude(pk=getattr(self, 'instance', None) and self.instance.pk).exists():
            raise serializers.ValidationError("Ya existe un club con este nombre")
        return value.strip()


class EmailUnicoMixin:
    def validate_email(self, value):
        email = value.strip().lower()
        duplicados = Usuario.objects.filter(email__iexact=email)
        if self.instance is not None:
            duplicados = duplicados.exclude(pk=self.instance.pk)
        if duplicados.exists():
            raise serializers.ValidationError("Este email ya está registrado")
        return email


class UsuarioSerializer(EmailUnicoMixin, serializers.ModelSerializer):
    nombre = serializers.CharField(source='first_name', required=False)
    apellido = serializers.CharField(source='last_name', required=False)
    password = serializers.CharField(write_only=True, required=False)
    
    class Meta:
        model = Usuario
        fields = ['id', 'email', 'password', 'first_name', 'last_name', 'nombre', 'apellido', 'rol', 'fecha_ingreso']

    def create(self, validated_data):
        password = validated_data.pop('password', None)
        with transaction.atomic():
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


class UsuarioCreateSerializer(EmailUnicoMixin, serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)

    class Meta:
        model = Usuario
        fields = ['id', 'email', 'password', 'first_name', 'last_name', 'rol', 'fecha_ingreso']

    def validate_password(self, value):
        if len(value) < 8:
            raise serializers.ValidationError("La contraseña debe tener al menos 8 caracteres")
        return value

    def create(self, validated_data):
        email = validated_data.get('email', '')
        with transaction.atomic():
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
    requiere_revision_novato = serializers.SerializerMethodField()
    estado_pago = serializers.SerializerMethodField()
    representantes = RepresentanteSerializer(many=True, read_only=True)
    club_info = serializers.SerializerMethodField()
    foto = serializers.ImageField(write_only=True, required=False, allow_null=True)
    foto_url = serializers.SerializerMethodField()
    ultima_asistencia = serializers.SerializerMethodField()
    socio_asociado = serializers.SerializerMethodField()
    nombre = serializers.SerializerMethodField()
    apellido = serializers.SerializerMethodField()
    fecha_nacimiento = serializers.SerializerMethodField()
    direccion = serializers.SerializerMethodField()
    email_contacto = serializers.SerializerMethodField()
    telefono = serializers.SerializerMethodField()
    numero_documento = serializers.SerializerMethodField()
    meses_adeudados = serializers.SerializerMethodField()
    meses_adeudados_count = serializers.SerializerMethodField()
    periodos_adeudados = serializers.SerializerMethodField()
    periodos_adeudados_count = serializers.SerializerMethodField()
    monto_tarifa = serializers.SerializerMethodField()
    modalidad_pago = serializers.ChoiceField(choices=Deportista.ModalidadPago.choices, required=False)
    monto_personalizado = serializers.DecimalField(max_digits=10, decimal_places=2, required=False, allow_null=True)
    horarios_info = serializers.SerializerMethodField()
    horarios_ids = serializers.PrimaryKeyRelatedField(
        source='horarios', queryset=Horario.objects.all(),
        many=True, required=False, write_only=True,
    )

    class Meta:
        model = Deportista
        fields = [
            'id', 'nombre', 'apellido', 'fecha_nacimiento', 'numero_documento',
            'fecha_inicio_entrenamiento', 'fecha_entrada_novato',
            'es_novato', 'estado_pago', 'ultimo_pago_fecha',
            'ultimo_pago_monto', 'categoria', 'tiempo_en_novato', 'requiere_revision_novato', 'activo',
            'direccion', 'tipo_sangre', 'email_contacto', 'telefono', 'foto', 'foto_url',
            'observaciones_medicas', 'representantes', 'club', 'club_info', 'ultima_asistencia',
            'socio_asociado', 'meses_adeudados', 'meses_adeudados_count',
            'periodos_adeudados', 'periodos_adeudados_count', 'monto_tarifa',
            'modalidad_pago', 'monto_personalizado',
            'horarios_info', 'horarios_ids'
        ]

    def get_horarios_info(self, obj):
        return [
            {
                'id': h.id,
                'hora': str(h.hora)[:5],
                'etiqueta': h.etiqueta,
                'nombre': str(h),
                'activo': h.activo,
                'dias_semana': h.dias_activos(),
            }
            for h in obj.horarios.all().order_by('hora')
        ]

    def get_nombre(self, obj):
        return obj.persona.nombre

    def get_apellido(self, obj):
        return obj.persona.apellido

    def get_fecha_nacimiento(self, obj):
        return obj.persona.fecha_nacimiento

    def get_numero_documento(self, obj):
        return obj.persona.cedula or ''

    def get_direccion(self, obj):
        return obj.persona.direccion

    def get_email_contacto(self, obj):
        return obj.persona.email

    def get_telefono(self, obj):
        return obj.persona.telefono

    def get_foto_url(self, obj):
        if not obj.foto:
            return None
        return _url_endpoint_media('deportista-foto', obj.pk)

    def get_ultima_asistencia(self, obj):
        cached = getattr(obj, '_prefetched_ultima_asistencia', None)
        if cached:
            ultima = cached[0]
            return {'fecha': str(ultima.fecha), 'presente': ultima.presente}
        ultima = Asistencia.objects.filter(deportista=obj).order_by('-fecha').first()
        if ultima:
            return {'fecha': str(ultima.fecha), 'presente': ultima.presente}
        return None

    def get_club_info(self, obj):
        if obj.club:
            return {
                'id': obj.club.id,
                'nombre': obj.club.nombre,
                'logo_url': obj.club.logo.url if obj.club.logo else None,
                'es_liga_cantonal': getattr(obj.club, 'es_liga_cantonal', False),
            }
        return None

    def get_categoria(self, obj):
        return obj.get_categoria()

    def get_tiempo_en_novato(self, obj):
        if obj.fecha_entrada_novato:
            delta = timezone.localtime() - obj.fecha_entrada_novato
            dias = delta.days
            meses = dias // 30
            return f"{meses} meses ({dias} días)"
        return None

    def get_requiere_revision_novato(self, obj):
        if not obj.es_novato or not obj.fecha_entrada_novato:
            return False
        delta = timezone.localtime() - obj.fecha_entrada_novato
        return delta.days >= 180

    def get_estado_pago(self, obj):
        return obj.pago_al_dia()

    def get_meses_adeudados(self, obj):
        meses = obj.meses_adeudados()
        return [str(m) for m in meses]

    def get_meses_adeudados_count(self, obj):
        return obj.meses_adeudados_count()

    def get_periodos_adeudados(self, obj):
        res = []
        for p in obj.periodos_adeudados():
            item = {**p}
            if 'inicio' in item and hasattr(item['inicio'], 'isoformat'):
                item['inicio'] = item['inicio'].isoformat()
            if 'fin' in item and hasattr(item['fin'], 'isoformat'):
                item['fin'] = item['fin'].isoformat()
            if 'mes_correspondiente' in item and hasattr(item['mes_correspondiente'], 'isoformat'):
                item['mes_correspondiente'] = item['mes_correspondiente'].isoformat()
            res.append(item)
        return res

    def get_periodos_adeudados_count(self, obj):
        return obj.periodos_adeudados_count()

    def get_monto_tarifa(self, obj):
        return str(obj.get_tarifa_monto())

    def get_socio_asociado(self, obj):
        vinculos = getattr(obj, '_socio_vinculos', None)
        if vinculos is not None:
            vinculo = vinculos[0] if vinculos else None
        else:
            vinculo = SocioDeportista.objects.filter(
                deportista=obj, activo=True
            ).select_related('socio__socio').first()
        if vinculo:
            socio = vinculo.socio.socio
            return {
                'id': socio.id,
                'nombre': socio.persona.nombre,
                'apellido': socio.persona.apellido,
                'tipo_responsabilidad': vinculo.tipo_responsabilidad,
            }
        return None

    def update(self, instance, validated_data):
        es_novato = validated_data.pop('es_novato', None)
        initial = getattr(self, 'initial_data', {})

        if 'modalidad_pago' in initial:
            request = self.context.get('request')
            if not (request and getattr(request.user, 'rol', None) == 'admin'):
                from rest_framework.exceptions import PermissionDenied
                raise PermissionDenied('Solo un administrador puede cambiar la modalidad de pago.')

        # Campos de persona (el front los envía planos; no son campos del modelo Deportista)
        persona = instance.persona
        persona_changed = False
        persona_map = {
            'nombre': 'nombre',
            'apellido': 'apellido',
            'fecha_nacimiento': 'fecha_nacimiento',
            'direccion': 'direccion',
            'email_contacto': 'email',
            'telefono': 'telefono',
            'numero_documento': 'cedula',
            'tipo_identificacion': 'tipo_identificacion',
        }
        for src, dst in persona_map.items():
            if src not in initial:
                continue
            val = initial.get(src)
            if src == 'fecha_nacimiento':
                from django.utils.dateparse import parse_date
                val = parse_date(str(val)) if val else None
                if not val:
                    raise serializers.ValidationError({'fecha_nacimiento': 'Fecha inválida'})
                hoy = timezone.localdate()
                if val > hoy:
                    raise serializers.ValidationError({'fecha_nacimiento': 'La fecha de nacimiento no puede ser posterior a la fecha de hoy'})
                min_date = hoy.replace(year=hoy.year - 100)
                if val < min_date:
                    raise serializers.ValidationError({'fecha_nacimiento': 'La fecha de nacimiento no es válida (más de 100 años)'})
                edad = hoy.year - val.year - ((hoy.month, hoy.day) < (val.month, val.day))
                if edad < 5:
                    raise serializers.ValidationError({'fecha_nacimiento': 'La fecha de nacimiento indica una edad menor a 5 años'})
            elif src in ('nombre', 'apellido'):
                val = '' if val is None else str(val).strip()
                if len(val) < 2:
                    raise serializers.ValidationError({src: f'El {src} debe tener al menos 2 caracteres'})
            elif src in ('direccion', 'telefono', 'email_contacto'):
                val = '' if val is None else str(val).strip()
            elif src == 'tipo_identificacion':
                val = (str(val).strip() if val else persona.tipo_identificacion) or 'CEDULA'
            elif src == 'numero_documento':
                val = '' if val is None else str(val).strip()
                tipo = initial.get('tipo_identificacion', persona.tipo_identificacion or 'CEDULA')
                if val:
                    if tipo == 'CEDULA':
                        if not val.isdigit() or len(val) != 10:
                            raise serializers.ValidationError({'numero_documento': 'La cédula ecuatoriana debe tener exactamente 10 dígitos numéricos'})
                    else:
                        if len(val) < 5 or len(val) > 20 or not val.replace('-', '').replace(' ', '').isalnum():
                            raise serializers.ValidationError({'numero_documento': 'El pasaporte debe tener entre 5 y 20 caracteres alfanuméricos'})
                    if Persona.objects.filter(cedula=val).exclude(pk=persona.pk).exists():
                        raise serializers.ValidationError({'numero_documento': 'Ya existe una persona registrada con este número de documento'})
                else:
                    val = None
            setattr(persona, dst, val)
            persona_changed = True

        if persona_changed:
            persona.save()

        for attr, value in validated_data.items():
            if attr == 'horarios':
                instance.horarios.set(value)
            elif hasattr(instance, attr):
                setattr(instance, attr, value)
        if es_novato is not None:
            if es_novato and not instance.es_novato:
                instance.es_novato = True
                instance.fecha_entrada_novato = timezone.localtime()
            elif not es_novato and instance.es_novato:
                instance.es_novato = False
                instance.fecha_entrada_novato = None
        instance.save()
        return instance


class DeportistaCreateSerializer(serializers.ModelSerializer):
    representantes = RepresentanteCreateSerializer(many=True, required=False)
    socio_id = serializers.IntegerField(required=False, write_only=True)
    persona_id_existente = serializers.IntegerField(required=False, write_only=True)
    nombre = serializers.CharField(max_length=100, write_only=True)
    apellido = serializers.CharField(max_length=100, write_only=True)
    fecha_nacimiento = serializers.DateField(write_only=True)
    fecha_inicio_entrenamiento = serializers.DateTimeField(
        required=False,
        input_formats=['iso-8601', '%Y-%m-%d', '%Y-%m-%dT%H:%M:%S', '%Y-%m-%dT%H:%M:%S.%f'],
        help_text='Solo admin. Fecha real de inicio (histórica). Default: hoy.',
    )
    es_novato = OptionalBooleanField(
        required=False,
        help_text='Solo admin. False = "Nadador (ya entrena)". Default: True.',
    )
    modalidad_pago = serializers.ChoiceField(
        choices=Deportista.ModalidadPago.choices,
        required=False,
        help_text='Solo admin. MENSUAL, SEMANAL o POR_SESION. Default: MENSUAL.',
    )
    activo = OptionalBooleanField(required=False)
    club = serializers.PrimaryKeyRelatedField(queryset=Club.objects.all(), required=True)
    direccion = serializers.CharField(max_length=255, required=False, allow_blank=True, write_only=True, default='')
    email_contacto = serializers.EmailField(required=False, allow_blank=True, write_only=True, default='')
    telefono = serializers.CharField(max_length=30, required=False, allow_blank=True, write_only=True, default='')
    numero_documento = serializers.CharField(max_length=30, required=False, allow_blank=True, write_only=True, default='')
    tipo_identificacion = serializers.ChoiceField(
        choices=[('CEDULA', 'Cédula Ecuatoriana'), ('PASAPORTE', 'Pasaporte Extranjero')],
        required=False, default='CEDULA', write_only=True,
    )
    horarios = serializers.PrimaryKeyRelatedField(
        queryset=Horario.objects.all(), many=True, required=False,
    )

    class Meta:
        model = Deportista
        fields = [
            'id', 'nombre', 'apellido', 'fecha_nacimiento', 'activo',
            'direccion', 'tipo_sangre', 'email_contacto', 'telefono', 'foto',
            'observaciones_medicas', 'representantes', 'club', 'socio_id',
            'numero_documento', 'tipo_identificacion', 'persona_id_existente',
            'fecha_inicio_entrenamiento', 'es_novato', 'modalidad_pago', 'horarios'
        ]
        extra_kwargs = {'foto': {'write_only': True, 'required': False}}

    def to_internal_value(self, data):
        if isinstance(data.get('representantes'), str):
            try:
                parsed = json.loads(data['representantes'])
            except (json.JSONDecodeError, TypeError):
                raise serializers.ValidationError(
                    {'representantes': 'Formato de representantes inválido.'}
                )
            mutable = {k: v for k, v in data.items()}
            mutable['representantes'] = parsed
            data = mutable
        return super().to_internal_value(data)

    def validate_club(self, value):
        if value is None:
            raise serializers.ValidationError("El club es requerido")
        if not Club.objects.filter(pk=value.pk, activo=True).exists():
            raise serializers.ValidationError("El club seleccionado no está disponible")
        return value

    def validate_fecha_nacimiento(self, value):
        hoy = timezone.localdate()
        if value > hoy:
            raise serializers.ValidationError("La fecha de nacimiento no puede ser posterior a la fecha de hoy")
        min_date = hoy.replace(year=hoy.year - 100)
        if value < min_date:
            raise serializers.ValidationError("La fecha de nacimiento no es válida (más de 100 años)")
        edad = hoy.year - value.year - ((hoy.month, hoy.day) < (value.month, value.day))
        if edad < 5:
            raise serializers.ValidationError("La fecha de nacimiento indica una edad menor a 5 años")
        return value

    def validate_fecha_inicio_entrenamiento(self, value):
        if value > timezone.now():
            raise serializers.ValidationError("La fecha de inicio de entrenamiento no puede ser posterior a la fecha y hora actual")
        return value

    def validate_nombre(self, value):
        if len(value.strip()) < 2:
            raise serializers.ValidationError("El nombre debe tener al menos 2 caracteres")
        return value.strip()

    def validate_apellido(self, value):
        if len(value.strip()) < 2:
            raise serializers.ValidationError("El apellido debe tener al menos 2 caracteres")
        return value.strip()

    def validate_numero_documento(self, value):
        value = value.strip()
        if not value:
            return value
        tipo_identificacion = self.initial_data.get('tipo_identificacion', 'CEDULA')
        if tipo_identificacion == 'CEDULA':
            if not value.isdigit() or len(value) != 10:
                raise serializers.ValidationError("La cédula ecuatoriana debe tener exactamente 10 dígitos numéricos")
        else:
            # Pasaporte: alfanumérico, longitud razonable
            if len(value) < 5 or len(value) > 20:
                raise serializers.ValidationError("El pasaporte debe tener entre 5 y 20 caracteres")
            if not value.replace('-', '').replace(' ', '').isalnum():
                raise serializers.ValidationError("El pasaporte solo puede contener letras, números, espacios o guiones")
        persona_id_existente = self.initial_data.get('persona_id_existente')
        if persona_id_existente:
            return value
        existing = Persona.objects.filter(cedula=value).first()
        if existing:
            has_deportista = Deportista.objects.filter(persona=existing).exists()
            has_socio = Socio.objects.filter(persona=existing).exists()
            if has_deportista:
                raise serializers.ValidationError(
                    "Ya existe un deportista registrado con este número de documento"
                )
            if has_socio:
                today = timezone.localdate()
                fn = existing.fecha_nacimiento
                edad = today.year - fn.year - ((today.month, today.day) < (fn.month, fn.day))
                if edad < 18:
                    raise serializers.ValidationError(
                        "Este número de documento ya está registrado para un socio menor de edad. "
                        "Un menor no puede ser su propio representante."
                    )
                raise serializers.ValidationError(
                    "Este número de documento ya está registrado para un socio. "
                    "Si el deportista es la misma persona, use la opción de vinculación existente."
                )
        return value

    def validate_persona_id_existente(self, value):
        try:
            persona = Persona.objects.get(pk=value)
        except Persona.DoesNotExist:
            raise serializers.ValidationError("La persona especificada no existe")
        if Deportista.objects.filter(persona=persona).exists():
            raise serializers.ValidationError("Esta persona ya está registrada como deportista")
        today = timezone.localdate()
        fn = persona.fecha_nacimiento
        edad = today.year - fn.year - ((today.month, today.day) < (fn.month, fn.day))
        if edad < 18:
            raise serializers.ValidationError(
                "No se puede vincular una persona menor de edad como deportista responsable de sí misma. "
                "La persona debe ser mayor de 18 años."
            )
        return value

    def validate_representantes(self, value):
        if len(value) < 1:
            raise serializers.ValidationError("Debe agregar al menos un representante/contacto de emergencia")
        if len(value) > 2:
            raise serializers.ValidationError("No se pueden agregar más de 2 representantes/contactos")
        return value

    def validate_socio_id(self, value):
        socio = Socio.objects.filter(pk=value, estado='ACTIVO').first()
        if not socio:
            raise serializers.ValidationError("El socio seleccionado no existe o no está activo")
        if socio.edad < 18:
            raise serializers.ValidationError("El socio responsable debe ser mayor de 18 años")
        pertenencia = PertenenciaSocioClub.objects.filter(socio=socio, estado='ACTIVO').first()
        if not pertenencia:
            raise serializers.ValidationError("El socio debe estar asociado a un club primero")
        return value

    def validate(self, data):
        campos_admin = ('fecha_inicio_entrenamiento', 'es_novato', 'modalidad_pago')
        enviados = [
            c for c in campos_admin
            if self.initial_data.get(c) not in (None, '')
        ]
        if enviados:
            request = self.context.get('request')
            es_admin = bool(request and getattr(request.user, 'rol', None) == 'admin')
            if not es_admin:
                from rest_framework.exceptions import PermissionDenied
                nombre_campos = ', '.join(f'"{c}"' for c in enviados)
                raise PermissionDenied(
                    f'Solo un administrador puede establecer {nombre_campos} al crear un deportista.'
                )
        persona_id_existente = self.initial_data.get('persona_id_existente')
        if persona_id_existente:
            socio = Socio.objects.filter(persona_id=persona_id_existente, estado='ACTIVO').first()
            if socio:
                pertenencia = PertenenciaSocioClub.objects.filter(
                    socio=socio, estado='ACTIVO'
                ).select_related('club').first()
                if pertenencia:
                    club_enviado = data.get('club')
                    if club_enviado and club_enviado.pk != pertenencia.club.pk:
                        raise serializers.ValidationError({
                            'club': 'El club no coincide con el club del socio responsable. '
                                    f'El socio pertenece al club "{pertenencia.club.nombre}".'
                        })
        return data

    def create(self, validated_data):
        representantes_data = validated_data.pop('representantes', [])
        horarios = validated_data.pop('horarios', [])
        socio_id = validated_data.pop('socio_id', None)
        persona_id_existente = validated_data.pop('persona_id_existente', None)
        numero_documento = validated_data.pop('numero_documento', '').strip()
        tipo_identificacion = validated_data.pop('tipo_identificacion', 'CEDULA')
        es_novato = validated_data.pop('es_novato', True)

        nombre = validated_data.pop('nombre')
        apellido = validated_data.pop('apellido')
        fecha_nacimiento = validated_data.pop('fecha_nacimiento')
        email_contacto = validated_data.pop('email_contacto', '')
        telefono = validated_data.pop('telefono', '')
        direccion = validated_data.pop('direccion', '')

        with transaction.atomic():
            if persona_id_existente:
                persona = Persona.objects.get(pk=persona_id_existente)
            else:
                persona_data = {
                    'nombre': nombre,
                    'apellido': apellido,
                    'fecha_nacimiento': fecha_nacimiento,
                    'email': email_contacto,
                    'telefono': telefono,
                    'direccion': direccion,
                    'tipo_identificacion': tipo_identificacion,
                }
                if numero_documento:
                    persona_data['cedula'] = numero_documento
                persona = Persona.objects.create(**persona_data)

            deportista = Deportista.objects.create(
                persona=persona,
                es_novato=es_novato,
                fecha_entrada_novato=timezone.localtime() if es_novato else None,
                **validated_data
            )
            if horarios:
                deportista.horarios.set(horarios)
            for rep_data in representantes_data:
                Representante.objects.create(deportista=deportista, **rep_data)
            if socio_id is not None:
                pertenencia = PertenenciaSocioClub.objects.filter(
                    socio_id=socio_id, estado='ACTIVO'
                ).first()
                if pertenencia:
                    SocioDeportista.objects.create(
                        socio=pertenencia,
                        deportista=deportista,
                        tipo_responsabilidad='PROPIO',
                        es_responsable_principal=True,
                    )
            elif persona_id_existente:
                socio = Socio.objects.filter(persona=persona, estado='ACTIVO').first()
                if socio:
                    pertenencia = PertenenciaSocioClub.objects.filter(
                        socio=socio, estado='ACTIVO'
                    ).first()
                    if pertenencia:
                        SocioDeportista.objects.create(
                            socio=pertenencia,
                            deportista=deportista,
                            tipo_responsabilidad='PROPIO',
                            es_responsable_principal=True,
                        )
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
        return f"{obj.Deportista.persona.nombre} {obj.Deportista.persona.apellido}"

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


class TarifaSerializer(serializers.ModelSerializer):
    class Meta:
        model = Tarifa
        fields = ['id', 'monto_mensual', 'monto_semanal', 'monto_sesion', 'dia_limite_pagos', 'institucion_bancaria', 'tipo_cuenta', 'datos_cuenta', 'activa']

    def validate_monto_mensual(self, value):
        if value < 0:
            raise serializers.ValidationError("El monto no puede ser negativo")
        return value

    def validate_monto_semanal(self, value):
        if value < 0:
            raise serializers.ValidationError("El monto no puede ser negativo")
        return value

    def validate_monto_sesion(self, value):
        if value < 0:
            raise serializers.ValidationError("El monto no puede ser negativo")
        return value

    def validate_dia_limite_pagos(self, value):
        if value < 1 or value > 28:
            raise serializers.ValidationError("El día límite debe estar entre 1 y 28")
        return value


def _errores_pago_novato(deportista, mes, monto, tipo_cobertura='MES'):
    """Valida un pago para un NOVATO según modalidad/cobertura.

    Mensual (compat): valida mes en rango de deuda y monto == tarifa vigente.
    Semanal/Sesión: valida monto > 0 y que exista tarifa configurada para la modalidad.
    Retorna dict {campo: mensaje} o {}."""
    errores = {}
    if not deportista.es_novato:
        return errores

    modalidad = getattr(deportista, 'modalidad_pago', None) or 'MENSUAL'
    # Compatibilidad: si viene mes_correspondiente sin tipo, tratar como mensual
    if modalidad == 'MENSUAL' or (tipo_cobertura == 'MES' and mes is not None):
        if mes is None:
            errores['mes_correspondiente'] = 'El mes es requerido para modalidad mensual'
            return errores
        mes_d1 = mes.replace(day=1)
        hoy_mes = timezone.localdate().replace(day=1)
        if mes_d1 > hoy_mes:
            errores['mes_correspondiente'] = 'No se puede pagar un mes futuro'
            return errores
        fecha_ref = deportista.fecha_entrada_novato or deportista.fecha_inicio_entrenamiento
        if hasattr(fecha_ref, 'date'):
            fecha_ref = timezone.localtime(fecha_ref).date()
        inicio = fecha_ref.replace(day=1)
        if mes_d1 < inicio:
            errores['mes_correspondiente'] = (
                'El mes no corresponde a la deuda del deportista '
                f'(la deuda inicia en {inicio.isoformat()})'
            )
        tarifa = deportista.get_tarifa_monto()
        if not tarifa:
            errores['monto'] = 'Debe configurarse la tarifa antes de registrar pagos'
        else:
            monto_dec = Decimal(str(monto)).quantize(Decimal('0.01'))
            tarifa_dec = Decimal(str(tarifa)).quantize(Decimal('0.01'))
            if monto_dec != tarifa_dec:
                errores['monto'] = (
                    f'El monto ($ {monto_dec:.2f}) no coincide con la tarifa '
                    f'vigente ($ {tarifa_dec:.2f}).'
                )
        return errores

    # No mensual
    tarifa = deportista.get_tarifa_monto()
    if not tarifa:
        errores['monto'] = f'Debe configurarse la tarifa para modalidad {modalidad} antes de registrar pagos'
    else:
        monto_dec = Decimal(str(monto)).quantize(Decimal('0.01'))
        tarifa_dec = Decimal(str(tarifa)).quantize(Decimal('0.01'))
        if monto_dec != tarifa_dec:
            errores['monto'] = (
                f'El monto ($ {monto_dec:.2f}) no coincide con la tarifa '
                f'vigente ($ {tarifa_dec:.2f}).'
            )
    return errores


class PagoDeportistaSerializer(serializers.Serializer):
    monto = serializers.FloatField(min_value=0.01)
    mes_correspondiente = serializers.DateField(required=False, allow_null=True)
    tipo_cobertura = serializers.ChoiceField(choices=[('MES','Mes'),('SEMANA','Semana'),('SESION','Sesión')], required=False, default='MES')
    periodo_inicio = serializers.DateField(required=False, allow_null=True)
    periodo_fin = serializers.DateField(required=False, allow_null=True)
    asistencia_id = serializers.IntegerField(required=False, allow_null=True)
    metodo_pago = serializers.ChoiceField(
        choices=[('efectivo', 'Efectivo'), ('transferencia', 'Transferencia')],
        default='efectivo'
    )
    notas = serializers.CharField(required=False, allow_blank=True, default='')
    numero_comprobante = serializers.CharField(required=False, allow_blank=True, default='')

    def validate_monto(self, value):
        if value <= 0:
            raise serializers.ValidationError("El monto debe ser mayor a 0")
        return value

    def validate_mes_correspondiente(self, value):
        if value is None:
            return value
        if value.day != 1:
            value = value.replace(day=1)
        if value > timezone.localdate().replace(day=1):
            raise serializers.ValidationError("No se puede pagar un mes futuro")
        return value

    def validate(self, data):
        mes = data.get('mes_correspondiente')
        tipo = data.get('tipo_cobertura') or 'MES'
        deportista_id = self.context.get('deportista_id')
        deportista = Deportista.objects.filter(pk=deportista_id).first() if deportista_id else None
        if deportista and deportista.es_novato:
            modalidad = getattr(deportista, 'modalidad_pago', None) or 'MENSUAL'
            if modalidad == 'MENSUAL':
                if not mes:
                    raise serializers.ValidationError({'mes_correspondiente': 'El mes es requerido para modalidad mensual'})
                errores = _errores_pago_novato(deportista, mes, data.get('monto'), tipo)
                if errores:
                    raise serializers.ValidationError(errores)
                duplicado = PagoHistorial.objects.filter(
                    Deportista_id=deportista_id,
                    mes_correspondiente=mes,
                    anulado=False
                ).exists()
                if duplicado:
                    raise serializers.ValidationError(
                        {'mes_correspondiente': f'Ya existe un pago válido para el mes {mes.strftime("%Y-%m")}'}
                    )
            elif modalidad == 'SEMANAL':
                inicio = data.get('periodo_inicio')
                if not inicio:
                    raise serializers.ValidationError({'periodo_inicio': 'La semana (fecha inicio) es requerida'})
                # normalizar a lunes
                inicio = inicio - timedelta(days=inicio.weekday())
                data['periodo_inicio'] = inicio
                data['periodo_fin'] = inicio + timedelta(days=6)
                data['tipo_cobertura'] = 'SEMANA'
                errores = _errores_pago_novato(deportista, None, data.get('monto'), 'SEMANA')
                if errores:
                    raise serializers.ValidationError(errores)
                duplicado = PagoHistorial.objects.filter(
                    Deportista_id=deportista_id, tipo_cobertura='SEMANA', periodo_inicio=inicio, anulado=False
                ).exists()
                if duplicado:
                    raise serializers.ValidationError({'periodo_inicio': 'Ya existe un pago válido para esa semana'})
            elif modalidad == 'POR_SESION':
                asistencia_id = data.get('asistencia_id')
                if not asistencia_id:
                    raise serializers.ValidationError({'asistencia_id': 'Debe seleccionar la sesión/asistencia a pagar'})
                from .models import Asistencia
                asistencia = Asistencia.objects.filter(pk=asistencia_id, deportista_id=deportista_id, presente=True).first()
                if not asistencia:
                    raise serializers.ValidationError({'asistencia_id': 'La asistencia no existe o no pertenece al deportista'})
                data['tipo_cobertura'] = 'SESION'
                data['periodo_inicio'] = asistencia.fecha
                data['periodo_fin'] = asistencia.fecha
                errores = _errores_pago_novato(deportista, None, data.get('monto'), 'SESION')
                if errores:
                    raise serializers.ValidationError(errores)
                duplicado = PagoHistorial.objects.filter(
                    Deportista_id=deportista_id, asistencia_id=asistencia_id, anulado=False
                ).exists()
                if duplicado:
                    raise serializers.ValidationError({'asistencia_id': 'Esa sesión ya fue pagada'})
        return data


class HorarioSerializer(serializers.ModelSerializer):
    dias_semana = serializers.SerializerMethodField()
    nombre = serializers.SerializerMethodField()

    class Meta:
        model = Horario
        fields = [
            'id', 'hora', 'etiqueta', 'activo', 'lunes', 'martes', 'miercoles',
            'jueves', 'viernes', 'sabado', 'domingo', 'dias_semana', 'nombre'
        ]

    def get_dias_semana(self, obj):
        return [label for label, campo in zip(Horario.DIA_LABELS, Horario.DIA_FIELDS) if getattr(obj, campo)]

    def get_nombre(self, obj):
        return str(obj)

    def validate(self, attrs):
        dias_enviados = [d for d in Horario.DIA_FIELDS if d in attrs]
        if self.instance is not None:
            for d in Horario.DIA_FIELDS:
                if d not in dias_enviados:
                    attrs[d] = getattr(self.instance, d)
            dias_enviados = Horario.DIA_FIELDS
        if not dias_enviados or not any(attrs.get(d, False) for d in dias_enviados):
            raise serializers.ValidationError(
                {'lunes': 'Debe seleccionar al menos un día de la semana.'}
            )
        return attrs


DIAS_ES = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo']


class AsistenciaLoteSerializer(serializers.Serializer):
    fecha = serializers.DateField()
    horario = serializers.PrimaryKeyRelatedField(
        queryset=Horario.objects.all(),
        error_messages={'does_not_exist': 'El horario seleccionado no existe.'},
    )
    registros = serializers.ListField(
        child=serializers.DictField(),
        min_length=1
    )

    def validate_fecha(self, value):
        if value > timezone.localdate():
            raise serializers.ValidationError("No se puede registrar asistencia en el futuro")
        return value

    def validate(self, data):
        fecha = data.get('fecha')
        horario = data.get('horario')
        if fecha and horario:
            if not horario.activo:
                raise serializers.ValidationError(
                    {'horario': f'El horario "{horario}" está desactivado. No se puede registrar asistencia.'}
                )
            if not horario.aplica_el_dia(fecha):
                dias = ', '.join(horario.dias_activos())
                raise serializers.ValidationError(
                    {'horario': f'El horario "{horario}" no aplica para el día {DIAS_ES[fecha.weekday()]}. '
                                f'Solo aplica: {dias}.'}
                )
        return data


class PagoHistorialSerializer(serializers.ModelSerializer):
    nombre_deportista = serializers.CharField(source='Deportista.__str__', read_only=True)
    nombre_usuario = serializers.SerializerMethodField()
    anulado_por_nombre = serializers.SerializerMethodField()
    comprobante_imagen = serializers.SerializerMethodField()

    class Meta:
        model = PagoHistorial
        fields = ['id', 'Deportista', 'nombre_deportista', 'monto', 'fecha_pago', 'mes_correspondiente', 'metodo_pago', 'usuario', 'nombre_usuario', 'notas', 'numero_comprobante', 'comprobante_imagen', 'anulado', 'motivo_anulacion', 'anulado_por', 'anulado_por_nombre', 'fecha_anulacion']

    def get_comprobante_imagen(self, obj):
        if not obj.comprobante_imagen:
            return None
        return _url_endpoint_media('pagohistorial-comprobante', obj.pk)

    def get_nombre_usuario(self, obj):
        return f"{obj.usuario.first_name} {obj.usuario.last_name}" if obj.usuario else None

    def get_anulado_por_nombre(self, obj):
        if not obj.anulado_por:
            return None
        u = obj.anulado_por
        return f"{u.first_name} {u.last_name}".strip() or u.email


class PagoHistorialCreateSerializer(serializers.ModelSerializer):
    asistencia_id = serializers.IntegerField(required=False, allow_null=True, write_only=True)

    class Meta:
        model = PagoHistorial
        fields = ['Deportista', 'monto', 'mes_correspondiente', 'tipo_cobertura', 'periodo_inicio', 'periodo_fin', 'asistencia', 'asistencia_id', 'metodo_pago', 'notas', 'numero_comprobante', 'comprobante_imagen']
        extra_kwargs = {'comprobante_imagen': {'write_only': True, 'required': False}, 'asistencia': {'required': False, 'allow_null': True}}

    def validate_monto(self, value):
        if value <= 0:
            raise serializers.ValidationError("El monto debe ser mayor a 0")
        return value

    def validate(self, data):
        deportista = data.get('Deportista')
        mes = data.get('mes_correspondiente')
        tipo = data.get('tipo_cobertura') or 'MES'
        if deportista:
            if not deportista.es_novato:
                raise serializers.ValidationError({'Deportista': 'Los nadadores (no novatos) no requieren pago'})
            modalidad = getattr(deportista, 'modalidad_pago', None) or 'MENSUAL'
            if modalidad == 'MENSUAL':
                if not mes:
                    raise serializers.ValidationError({'mes_correspondiente': 'El mes es requerido para modalidad mensual'})
                errores = _errores_pago_novato(deportista, mes, data.get('monto'), tipo)
                duplicado = PagoHistorial.objects.filter(
                    Deportista=deportista,
                    mes_correspondiente=mes.replace(day=1),
                    anulado=False
                ).exists()
                if duplicado:
                    errores['mes_correspondiente'] = f'Ya existe un pago válido para el mes {mes.strftime("%Y-%m")}'
                if errores:
                    raise serializers.ValidationError(errores)
                data['tipo_cobertura'] = 'MES'
                data['periodo_inicio'] = mes.replace(day=1)
                data['periodo_fin'] = mes.replace(day=1)
            elif modalidad == 'SEMANAL':
                inicio = data.get('periodo_inicio')
                if not inicio:
                    raise serializers.ValidationError({'periodo_inicio': 'La semana (fecha inicio) es requerida'})
                inicio = inicio - timedelta(days=inicio.weekday())
                data['periodo_inicio'] = inicio
                data['periodo_fin'] = inicio + timedelta(days=6)
                data['tipo_cobertura'] = 'SEMANA'
                errores = _errores_pago_novato(deportista, None, data.get('monto'), 'SEMANA')
                if errores:
                    raise serializers.ValidationError(errores)
                if PagoHistorial.objects.filter(Deportista=deportista, tipo_cobertura='SEMANA', periodo_inicio=inicio, anulado=False).exists():
                    raise serializers.ValidationError({'periodo_inicio': 'Ya existe un pago válido para esa semana'})
            elif modalidad == 'POR_SESION':
                asistencia = data.get('asistencia')
                asistencia_id = data.pop('asistencia_id', None)
                if not asistencia and asistencia_id:
                    from .models import Asistencia
                    asistencia = Asistencia.objects.filter(pk=asistencia_id, deportista=deportista, presente=True).first()
                if not asistencia:
                    raise serializers.ValidationError({'asistencia': 'Debe seleccionar una sesión/asistencia válida'})
                data['asistencia'] = asistencia
                data['tipo_cobertura'] = 'SESION'
                data['periodo_inicio'] = asistencia.fecha
                data['periodo_fin'] = asistencia.fecha
                errores = _errores_pago_novato(deportista, None, data.get('monto'), 'SESION')
                if errores:
                    raise serializers.ValidationError(errores)
                if PagoHistorial.objects.filter(Deportista=deportista, asistencia=asistencia, anulado=False).exists():
                    raise serializers.ValidationError({'asistencia': 'Esa sesión ya fue pagada'})
        return data


class AsistenciaSerializer(serializers.ModelSerializer):
    nombre_deportista = serializers.SerializerMethodField()
    nombre_registrado_por = serializers.SerializerMethodField()
    horario_nombre = serializers.SerializerMethodField()

    class Meta:
        model = Asistencia
        fields = ['id', 'deportista', 'nombre_deportista', 'fecha', 'horario', 'horario_nombre', 'presente', 'observaciones', 'registrado_por', 'nombre_registrado_por', 'fecha_registro']

    def get_nombre_deportista(self, obj):
        return f"{obj.deportista.persona.nombre} {obj.deportista.persona.apellido}"

    def get_nombre_registrado_por(self, obj):
        if obj.registrado_por:
            return f"{obj.registrado_por.first_name} {obj.registrado_por.last_name}".strip() or obj.registrado_por.email
        return None

    def get_horario_nombre(self, obj):
        return str(obj.horario) if obj.horario_id else None


class AsistenciaCreateSerializer(serializers.ModelSerializer):
    horario = serializers.PrimaryKeyRelatedField(
        queryset=Horario.objects.all(),
        error_messages={'does_not_exist': 'El horario seleccionado no existe.'},
    )

    class Meta:
        model = Asistencia
        fields = ['id', 'deportista', 'fecha', 'horario', 'presente', 'observaciones']

    def validate_fecha(self, value):
        if value > timezone.localdate():
            raise serializers.ValidationError("No se puede registrar asistencia en el futuro")
        return value

    def validate(self, data):
        fecha = data.get('fecha')
        horario = data.get('horario')
        if fecha and horario:
            if not horario.activo:
                raise serializers.ValidationError(
                    {'horario': f'El horario "{horario}" está desactivado. No se puede registrar asistencia.'}
                )
            if not horario.aplica_el_dia(fecha):
                dias = ', '.join(horario.dias_activos())
                raise serializers.ValidationError(
                    {'horario': f'El horario "{horario}" no aplica para el día {DIAS_ES[fecha.weekday()]}. '
                                f'Solo aplica: {dias}.'}
                )
        return data


# =====================================================
# SERIALIZERS: SOCIOS
# =====================================================

class SocioSerializer(serializers.ModelSerializer):
    edad = serializers.SerializerMethodField()
    es_mayor_edad = serializers.SerializerMethodField()
    clubes = serializers.SerializerMethodField()
    deportistas_asociados = serializers.SerializerMethodField()
    nombre = serializers.SerializerMethodField()
    apellido = serializers.SerializerMethodField()
    fecha_nacimiento = serializers.SerializerMethodField()
    numero_documento = serializers.SerializerMethodField()
    email = serializers.SerializerMethodField()
    telefono = serializers.SerializerMethodField()
    direccion = serializers.SerializerMethodField()

    class Meta:
        model = Socio
        fields = [
            'id', 'nombre', 'apellido', 'fecha_nacimiento', 'numero_documento',
            'email', 'telefono', 'direccion', 'estado', 'motivo_retiro',
            'fecha_registro', 'edad', 'es_mayor_edad', 'clubes',
            'deportistas_asociados'
        ]

    def get_nombre(self, obj):
        return obj.persona.nombre

    def get_apellido(self, obj):
        return obj.persona.apellido

    def get_fecha_nacimiento(self, obj):
        return obj.persona.fecha_nacimiento

    def get_numero_documento(self, obj):
        return obj.persona.cedula

    def get_email(self, obj):
        return obj.persona.email

    def get_telefono(self, obj):
        return obj.persona.telefono

    def get_direccion(self, obj):
        return obj.persona.direccion

    def get_edad(self, obj):
        return obj.edad

    def get_es_mayor_edad(self, obj):
        return obj.es_mayor_de_edad

    def get_clubes(self, obj):
        cached = getattr(obj, '_prefetched_clubes_activos', None)
        if cached is not None:
            return [
                {'id': p.club.id, 'nombre': p.club.nombre, 'estado': p.estado}
                for p in cached
            ]
        return [
            {'id': p.club.id, 'nombre': p.club.nombre, 'estado': p.estado}
            for p in obj.pertenencias.select_related('club').all()
        ]

    def get_deportistas_asociados(self, obj):
        all_vinculos = []
        for pertenencia in obj.pertenencias.all():
            vinculos = getattr(pertenencia, 'deportistas_asociados', None)
            if vinculos is not None:
                all_vinculos.extend([v for v in vinculos.all() if v.activo])
            else:
                all_vinculos.extend(
                    SocioDeportista.objects.filter(
                        socio=pertenencia, activo=True
                    ).select_related('deportista')
                )
        return [
            {
                'id': v.deportista.id,
                'nombre': v.deportista.persona.nombre,
                'apellido': v.deportista.persona.apellido,
                'tipo_responsabilidad': v.tipo_responsabilidad,
                'es_principal': v.es_responsable_principal,
            }
            for v in all_vinculos
        ]


class SocioCreateSerializer(serializers.ModelSerializer):
    club_id = serializers.IntegerField(required=False, write_only=True)
    deportistas = serializers.ListField(
        child=serializers.DictField(),
        required=False,
        write_only=True,
        help_text='Lista de deportistas a asociar: [{deportista_id, tipo_responsabilidad, es_principal}]'
    )
    nombre = serializers.CharField(max_length=100, write_only=True)
    apellido = serializers.CharField(max_length=100, write_only=True)
    fecha_nacimiento = serializers.DateField(write_only=True)
    numero_documento = serializers.CharField(max_length=30, write_only=True)
    email = serializers.EmailField(required=False, write_only=True, default='')
    telefono = serializers.CharField(max_length=20, required=False, write_only=True, default='')
    direccion = serializers.CharField(required=False, write_only=True, default='', style={'base_template': 'textarea.html'})

    class Meta:
        model = Socio
        fields = [
            'id', 'nombre', 'apellido', 'fecha_nacimiento', 'numero_documento',
            'email', 'telefono', 'direccion', 'club_id', 'deportistas'
        ]

    def validate_fecha_nacimiento(self, value):
        hoy = timezone.localdate()
        if value > hoy:
            raise serializers.ValidationError("La fecha de nacimiento no puede ser futura")
        edad = hoy.year - value.year - (
            (hoy.month, hoy.day) < (value.month, value.day)
        )
        if edad < 18:
            raise serializers.ValidationError("Un socio debe ser mayor de 18 años")
        return value

    def validate_nombre(self, value):
        if len(value.strip()) < 2:
            raise serializers.ValidationError("El nombre debe tener al menos 2 caracteres")
        return value.strip()

    def validate_apellido(self, value):
        if len(value.strip()) < 2:
            raise serializers.ValidationError("El apellido debe tener al menos 2 caracteres")
        return value.strip()

    def validate_numero_documento(self, value):
        if Persona.objects.filter(cedula=value).exists():
            socio = getattr(self, 'instance', None)
            if socio is None or socio.persona is None or socio.persona.cedula != value:
                raise serializers.ValidationError("Ya existe un socio con este número de documento")
        return value.strip()

    def validate_club_id(self, value):
        if value is not None:
            if not Club.objects.filter(pk=value, activo=True).exists():
                raise serializers.ValidationError("El club seleccionado no está disponible")
        return value

    def validate_deportistas(self, value):
        for item in value:
            if 'deportista_id' not in item:
                raise serializers.ValidationError("Cada deportista debe tener 'deportista_id'")
            if 'tipo_responsabilidad' not in item:
                raise serializers.ValidationError("Cada deportista debe tener 'tipo_responsabilidad'")
            if not Deportista.objects.filter(pk=item['deportista_id'], activo=True).exists():
                raise serializers.ValidationError(f"Deportista {item['deportista_id']} no encontrado o inactivo")
        return value

    def create(self, validated_data):
        club_id = validated_data.pop('club_id', None)
        deportistas_data = validated_data.pop('deportistas', [])
        persona_data = {
            'nombre': validated_data.pop('nombre'),
            'apellido': validated_data.pop('apellido'),
            'fecha_nacimiento': validated_data.pop('fecha_nacimiento'),
            'cedula': validated_data.pop('numero_documento'),
            'email': validated_data.pop('email', ''),
            'telefono': validated_data.pop('telefono', ''),
            'direccion': validated_data.pop('direccion', ''),
        }
        with transaction.atomic():
            persona = Persona.objects.create(**persona_data)
            socio = Socio.objects.create(persona=persona, **validated_data)

            # Asociar al club si se proporcionó
            if club_id:
                PertenenciaSocioClub.objects.create(
                    socio=socio,
                    club_id=club_id,
                    estado='ACTIVO'
                )

            # Asociar deportistas
            for dep_data in deportistas_data:
                pertenencia = PertenenciaSocioClub.objects.filter(
                    socio=socio, club__deportistas__id=dep_data['deportista_id']
                ).first()
                if pertenencia:
                    SocioDeportista.objects.create(
                        socio=pertenencia,
                        deportista_id=dep_data['deportista_id'],
                        tipo_responsabilidad=dep_data['tipo_responsabilidad'],
                        es_responsable_principal=dep_data.get('es_principal', False)
                    )

        return socio

    def update(self, instance, validated_data):
        club_id = validated_data.pop('club_id', None)
        deportistas_data = validated_data.pop('deportistas', None)
        persona_data = {}
        for field in ('nombre', 'apellido', 'fecha_nacimiento', 'numero_documento', 'email', 'telefono', 'direccion'):
            if field in validated_data:
                persona_data[field] = validated_data.pop(field)

        with transaction.atomic():
            if persona_data:
                persona = instance.persona
                if 'numero_documento' in persona_data:
                    persona.cedula = persona_data.pop('numero_documento')
                for attr, value in persona_data.items():
                    setattr(persona, attr, value)
                persona.save()

            for attr, value in validated_data.items():
                setattr(instance, attr, value)
            instance.save()

            # Actualizar club si se proporcionó
            if club_id is not None:
                PertenenciaSocioClub.objects.filter(
                    socio=instance
                ).update(estado='INACTIVO')
                PertenenciaSocioClub.objects.create(
                    socio=instance,
                    club_id=club_id,
                    estado='ACTIVO'
                )

            # Actualizar deportistas si se proporcionaron
            if deportistas_data is not None:
                SocioDeportista.objects.filter(
                    socio__socio=instance
                ).update(activo=False)
                for dep_data in deportistas_data:
                    pertenencia = PertenenciaSocioClub.objects.filter(
                        socio=instance
                    ).first()
                    if pertenencia:
                        SocioDeportista.objects.update_or_create(
                            socio=pertenencia,
                            deportista_id=dep_data['deportista_id'],
                            defaults={
                                'tipo_responsabilidad': dep_data['tipo_responsabilidad'],
                                'es_responsable_principal': dep_data.get('es_principal', False),
                                'activo': True,
                            }
                        )

        return instance


class PertenenciaSocioClubSerializer(serializers.ModelSerializer):
    socio_info = serializers.SerializerMethodField()
    club_info = serializers.SerializerMethodField()

    class Meta:
        model = PertenenciaSocioClub
        fields = ['id', 'socio', 'club', 'estado', 'fecha_inicio', 'fecha_fin',
                  'socio_info', 'club_info']

    def get_socio_info(self, obj):
        return {'id': obj.socio.id, 'nombre': f"{obj.socio.persona.nombre} {obj.socio.persona.apellido}"}

    def get_club_info(self, obj):
        return {'id': obj.club.id, 'nombre': obj.club.nombre}


class SocioDeportistaSerializer(serializers.ModelSerializer):
    socio_info = serializers.SerializerMethodField()
    deportista_info = serializers.SerializerMethodField()

    class Meta:
        model = SocioDeportista
        fields = ['id', 'socio', 'deportista', 'tipo_responsabilidad',
                  'es_responsable_principal', 'fecha_asociacion', 'activo',
                  'socio_info', 'deportista_info']

    def get_socio_info(self, obj):
        return {
            'id': obj.socio.id,
            'nombre': f"{obj.socio.socio.persona.nombre} {obj.socio.socio.persona.apellido}",
            'club': obj.socio.club.nombre,
        }

    def get_deportista_info(self, obj):
        return {
            'id': obj.deportista.id,
            'nombre': obj.deportista.persona.nombre,
            'apellido': obj.deportista.persona.apellido,
        }


class SocioDeportistaCreateSerializer(serializers.ModelSerializer):
    socio_pk = serializers.IntegerField(write_only=True, help_text='ID del socio (no de la pertenencia)')

    class Meta:
        model = SocioDeportista
        fields = ['socio_pk', 'deportista', 'tipo_responsabilidad', 'es_responsable_principal']

    def validate_socio_pk(self, value):
        if not Socio.objects.filter(pk=value, estado='ACTIVO').exists():
            raise serializers.ValidationError("El socio no existe o no está activo")
        return value

    def validate(self, data):
        socio_pk = data.pop('socio_pk')
        socio = Socio.objects.get(pk=socio_pk)
        deportista = data['deportista']

        # Validar que el socio sea mayor de edad
        if socio.edad < 18:
            raise serializers.ValidationError("El socio responsable debe ser mayor de 18 años")

        # Buscar pertenencia activa del socio en algún club
        pertenencia = PertenenciaSocioClub.objects.filter(
            socio=socio, estado='ACTIVO'
        ).first()

        if not pertenencia:
            raise serializers.ValidationError("El socio debe estar asociado a un club primero")

        # Validar que no se vincule a sí mismo (si el socio tiene documento)
        socio_documento = socio.persona.cedula if socio.persona else None
        deportista_documento = deportista.persona.cedula if deportista.persona else None
        if socio_documento and deportista_documento and socio_documento == deportista_documento:
            # Solo permitir si es tipo PROPIO (el socio es el deportista)
            if data.get('tipo_responsabilidad') != 'PROPIO':
                raise serializers.ValidationError("Un socio no puede ser responsable de sí mismo")

        data['socio'] = pertenencia
        return data


# =====================================================
# SERIALIZERS: COMPETENCIAS
# =====================================================

class CompetenciaSerializer(serializers.ModelSerializer):
    club_organizador_info = serializers.SerializerMethodField()
    participantes_count = serializers.SerializerMethodField()

    class Meta:
        model = Competencia
        fields = [
            'id', 'nombre', 'descripcion', 'tipo', 'fecha_inicio', 'fecha_fin',
            'fecha_limite_inscripcion', 'lugar', 'piscina', 'estado',
            'club_organizador', 'club_organizador_info', 'creado_por',
            'fecha_creacion', 'participantes_count'
        ]

    def get_club_organizador_info(self, obj):
        if obj.club_organizador:
            return {'id': obj.club_organizador.id, 'nombre': obj.club_organizador.nombre}
        return None

    def get_participantes_count(self, obj):
        return obj.participaciones.count()


class CompetenciaCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Competencia
        fields = [
            'id', 'nombre', 'descripcion', 'tipo', 'fecha_inicio', 'fecha_fin',
            'fecha_limite_inscripcion', 'lugar', 'piscina', 'estado',
            'club_organizador'
        ]

    def validate_nombre(self, value):
        if len(value.strip()) < 3:
            raise serializers.ValidationError("El nombre debe tener al menos 3 caracteres")
        return value.strip()

    def validate(self, data):
        if data['fecha_fin'] < data['fecha_inicio']:
            raise serializers.ValidationError(
                {'fecha_fin': 'La fecha de fin no puede ser anterior a la de inicio'}
            )
        if data.get('fecha_limite_inscripcion') and data['fecha_limite_inscripcion'] > data['fecha_inicio']:
            raise serializers.ValidationError(
                {'fecha_limite_inscripcion': 'La fecha límite no puede ser posterior al inicio'}
            )
        return data


class ParticipacionCompetenciaSerializer(serializers.ModelSerializer):
    deportista_info = serializers.SerializerMethodField()
    evento_info = serializers.SerializerMethodField()
    competencia_info = serializers.SerializerMethodField()

    class Meta:
        model = ParticipacionCompetencia
        fields = [
            'id', 'evento', 'competencia', 'deportista', 'prueba', 'estilo', 'distancia',
            'tiempo_segundos', 'posicion', 'eliminatoria', 'completado',
            'descalificado', 'motivo_descalificacion', 'registrado_por',
            'fecha_registro', 'deportista_info', 'evento_info', 'competencia_info'
        ]

    def get_deportista_info(self, obj):
        return {
            'id': obj.deportista.id,
            'nombre': obj.deportista.persona.nombre,
            'apellido': obj.deportista.persona.apellido,
        }

    def get_evento_info(self, obj):
        ref = obj.evento or obj.competencia
        if not ref:
            return None
        return {'id': ref.id, 'nombre': ref.nombre, 'estado': ref.estado}

    def get_competencia_info(self, obj):
        return self.get_evento_info(obj)


class ParticipacionCompetenciaCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = ParticipacionCompetencia
        fields = [
            'evento', 'competencia', 'deportista', 'prueba', 'estilo', 'distancia',
            'tiempo_segundos', 'posicion', 'eliminatoria', 'completado',
            'descalificado', 'motivo_descalificacion'
        ]

    def validate(self, data):
        evento = data.get('evento') or getattr(self.instance, 'evento', None)
        competencia = data.get('competencia') or getattr(self.instance, 'competencia', None)
        if not evento and not competencia:
            raise serializers.ValidationError({'evento': 'El evento es requerido'})
        ref = evento or competencia
        estado = getattr(ref, 'estado', None)
        if estado in ('FINALIZADO', 'FINALIZADA', 'CANCELADO', 'CANCELADA'):
            raise serializers.ValidationError({'evento': 'No se puede inscribir en un evento finalizado o cancelado'})
        return data

    def validate_deportista(self, value):
        if not value.activo:
            raise serializers.ValidationError("Solo deportistas activos pueden participar")
        return value

    def validate_tiempo_segundos(self, value):
        if value is not None and value <= 0:
            raise serializers.ValidationError("El tiempo debe ser mayor a 0")
        return value


class CartaJustificacionSerializer(serializers.ModelSerializer):
    deportista_info = serializers.SerializerMethodField()
    archivo_pdf_url = serializers.SerializerMethodField()

    class Meta:
        model = CartaJustificacion
        fields = [
            'id', 'deportista', 'deportista_info', 'evento', 'institucion',
            'ciudad', 'fecha_inicio', 'fecha_fin', 'responsable', 'cargo',
            'fecha_emision', 'archivo_pdf', 'archivo_pdf_url', 'origen',
            'fecha_creacion', 'creado_por'
        ]
        read_only_fields = ['fecha_creacion', 'creado_por', 'archivo_pdf_url']

    def get_deportista_info(self, obj):
        return {
            'id': obj.deportista.id,
            'nombre': obj.deportista.persona.nombre,
            'apellido': obj.deportista.persona.apellido,
        }

    def get_archivo_pdf_url(self, obj):
        if not obj.archivo_pdf:
            return None
        return _url_endpoint_media('cartajustificacion-archivo', obj.pk)


class EventoSerializer(serializers.ModelSerializer):
    club_organizador_info = serializers.SerializerMethodField()
    creado_por_info = serializers.SerializerMethodField()
    participaciones_count = serializers.SerializerMethodField()

    class Meta:
        model = Evento
        fields = [
            'id', 'nombre', 'descripcion', 'tipo', 'fecha_inicio', 'fecha_fin', 'fecha_limite_inscripcion',
            'lugar', 'piscina', 'estado', 'club_organizador', 'club_organizador_info',
            'creado_por', 'creado_por_info', 'fecha_creacion', 'fecha_actualizacion',
            'participaciones_count'
        ]

    def get_club_organizador_info(self, obj):
        if obj.club_organizador:
            return {'id': obj.club_organizador.id, 'nombre': obj.club_organizador.nombre}
        return None

    def get_creado_por_info(self, obj):
        if obj.creado_por:
            return {'id': obj.creado_por.id, 'nombre': f"{obj.creado_por.first_name} {obj.creado_por.last_name}".strip() or obj.creado_por.email}
        return None

    def get_participaciones_count(self, obj):
        return obj.participaciones.count()


class EventoCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Evento
        fields = [
            'id', 'nombre', 'descripcion', 'tipo', 'fecha_inicio', 'fecha_fin', 'fecha_limite_inscripcion',
            'lugar', 'piscina', 'estado', 'club_organizador'
        ]

    def validate_nombre(self, value):
        if len(value.strip()) < 3:
            raise serializers.ValidationError("El nombre debe tener al menos 3 caracteres")
        return value.strip()

    def validate(self, data):
        if data['fecha_fin'] < data['fecha_inicio']:
            raise serializers.ValidationError(
                {'fecha_fin': 'La fecha de fin no puede ser anterior a la de inicio'}
            )
        if data.get('fecha_limite_inscripcion') and data['fecha_limite_inscripcion'] > data['fecha_inicio']:
            raise serializers.ValidationError(
                {'fecha_limite_inscripcion': 'La fecha límite no puede ser posterior al inicio'}
            )
        return data


class ParticipacionEventoSerializer(serializers.ModelSerializer):
    deportista_info = serializers.SerializerMethodField()
    evento_info = serializers.SerializerMethodField()
    url_respuesta = serializers.SerializerMethodField()

    class Meta:
        model = ParticipacionEvento
        fields = [
            'id', 'evento', 'evento_info', 'deportista', 'deportista_info',
            'estado', 'canal_contacto', 'fecha_invitacion', 'fecha_respuesta',
            'token_respuesta', 'observaciones', 'url_respuesta'
        ]
        read_only_fields = ['fecha_invitacion', 'token_respuesta', 'url_respuesta']

    def get_deportista_info(self, obj):
        return {
            'id': obj.deportista.id,
            'nombre': obj.deportista.persona.nombre,
            'apellido': obj.deportista.persona.apellido,
            'telefono': obj.deportista.persona.telefono,
        }

    def get_evento_info(self, obj):
        return {
            'id': obj.evento.id,
            'nombre': obj.evento.nombre,
            'fecha_inicio': obj.evento.fecha_inicio,
            'fecha_fin': obj.evento.fecha_fin,
            'lugar': obj.evento.lugar,
        }

    def get_url_respuesta(self, obj):
        request = self.context.get('request')
        return obj.get_url_respuesta(request)


class ParticipacionEventoResponderSerializer(serializers.Serializer):
    estado = serializers.ChoiceField(choices=[('CONFIRMADO', 'Confirmado'), ('RECHAZADO', 'Rechazado')])
    observaciones = serializers.CharField(required=False, allow_blank=True, default='')


class GananciaDeportistaSerializer(serializers.ModelSerializer):
    deportista_info = serializers.SerializerMethodField()
    evento_info = serializers.SerializerMethodField()
    registrado_por_info = serializers.SerializerMethodField()
    comprobante_url = serializers.SerializerMethodField()

    class Meta:
        model = GananciaDeportista
        fields = [
            'id', 'deportista', 'deportista_info', 'evento', 'evento_info',
            'monto', 'fecha_pago', 'metodo_pago', 'estado', 'notas',
            'comprobante', 'comprobante_url', 'registrado_por', 'registrado_por_info',
            'fecha_registro'
        ]
        read_only_fields = ['fecha_registro', 'registrado_por']

    def get_deportista_info(self, obj):
        return {
            'id': obj.deportista.id,
            'nombre': obj.deportista.persona.nombre,
            'apellido': obj.deportista.persona.apellido,
        }

    def get_evento_info(self, obj):
        return {
            'id': obj.evento.id,
            'nombre': obj.evento.nombre,
            'fecha_inicio': obj.evento.fecha_inicio,
            'fecha_fin': obj.evento.fecha_fin,
        }

    def get_registrado_por_info(self, obj):
        if obj.registrado_por:
            return {'id': obj.registrado_por.id, 'nombre': f"{obj.registrado_por.first_name} {obj.registrado_por.last_name}".strip() or obj.registrado_por.email}
        return None

    def get_comprobante_url(self, obj):
        if not obj.comprobante:
            return None
        return _url_endpoint_media('gananciadeportista-comprobante', obj.pk)


class GananciaDeportistaCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = GananciaDeportista
        fields = ['deportista', 'evento', 'monto', 'fecha_pago', 'metodo_pago', 'estado', 'notas', 'comprobante']

    def validate_monto(self, value):
        if value <= 0:
            raise serializers.ValidationError("El monto debe ser mayor a 0")
        return value


class ReporteRecaudacionSerializer(serializers.Serializer):
    fecha_desde = serializers.DateField(required=False)
    fecha_hasta = serializers.DateField(required=False)
    club = serializers.IntegerField(required=False)
    metodo_pago = serializers.CharField(required=False)
    categoria = serializers.CharField(required=False)
    estado_pago = serializers.CharField(required=False)


class ReporteInscripcionesSerializer(serializers.Serializer):
    fecha_desde = serializers.DateField(required=False)
    fecha_hasta = serializers.DateField(required=False)
    club = serializers.IntegerField(required=False)
    competencia = serializers.IntegerField(required=False)
    categoria = serializers.CharField(required=False)
    estado = serializers.CharField(required=False)