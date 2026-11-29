# apps/users/serializers.py
from django.contrib.auth.password_validation import validate_password
from django.db import transaction
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from .models import Business, User


def normalizar_correo(value, exclude_pk=None):
    value = value.lower()
    qs = User.objects.filter(username=value)
    if exclude_pk:
        qs = qs.exclude(pk=exclude_pk)
    if qs.exists():
        raise serializers.ValidationError('Ya existe una cuenta con este correo.')
    return value


class BusinessSerializer(serializers.ModelSerializer):
    class Meta:
        model = Business
        fields = ['id', 'nombre', 'moneda', 'stock_minimo_defecto']


class UserSerializer(serializers.ModelSerializer):
    business = BusinessSerializer(read_only=True)

    class Meta:
        model = User
        fields = ['id', 'email', 'first_name', 'rol', 'is_active', 'business']


class RegisterSerializer(serializers.Serializer):
    negocio = serializers.CharField(max_length=120)
    nombre = serializers.CharField(max_length=150)
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)

    def validate_email(self, value):
        return normalizar_correo(value)

    def validate_password(self, value):
        validate_password(value)
        return value

    @transaction.atomic
    def create(self, data):
        business = Business.objects.create(nombre=data['negocio'])
        return User.objects.create_user(
            username=data['email'], email=data['email'], password=data['password'],
            first_name=data['nombre'], business=business, rol=User.Rol.OWNER,
        )


class LoginSerializer(TokenObtainPairSerializer):
    def validate(self, attrs):
        attrs[self.username_field] = attrs[self.username_field].lower()
        data = super().validate(attrs)
        data['user'] = UserSerializer(self.user).data
        return data


class OperatorSerializer(serializers.ModelSerializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, required=False)

    class Meta:
        model = User
        fields = ['id', 'email', 'first_name', 'rol', 'is_active', 'password']
        read_only_fields = ['id']

    def validate_email(self, value):
        return normalizar_correo(value, self.instance.pk if self.instance else None)

    def validate_password(self, value):
        validate_password(value)
        return value

    def create(self, validated):
        password = validated.pop('password', None)
        if not password:
            raise serializers.ValidationError({'password': 'La contraseña es obligatoria.'})
        # 'business' llega desde el mixin (perform_create)
        return User.objects.create_user(username=validated['email'], password=password, **validated)

    def update(self, instance, validated):
        password = validated.pop('password', None)
        validated.pop('email', None)   # el correo no se cambia
        user = super().update(instance, validated)
        if password:
            user.set_password(password)
            user.save()
        return user