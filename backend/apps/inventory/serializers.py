# apps/inventory/serializers.py
from rest_framework import serializers

from apps.common.fields import BusinessPrimaryKeyField
from apps.common.validators import validar_unico_en_negocio
from apps.users.models import User
from .models import Category, Product, Supplier


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ['id', 'nombre']

    def validate_nombre(self, value):
        return validar_unico_en_negocio(self, Category, 'nombre', value, 'Ya existe una categoría con este nombre.')


class SupplierSerializer(serializers.ModelSerializer):
    class Meta:
        model = Supplier
        fields = ['id', 'nombre', 'telefono']

    def validate_nombre(self, value):
        return validar_unico_en_negocio(self, Supplier, 'nombre', value, 'Ya existe un proveedor con este nombre.')


class ProductSerializer(serializers.ModelSerializer):
    category = BusinessPrimaryKeyField(queryset=Category.objects.all(), required=False, allow_null=True)
    proveedor = BusinessPrimaryKeyField(queryset=Supplier.objects.all(), required=False, allow_null=True)
    estado_stock = serializers.CharField(read_only=True)
    barcode = serializers.CharField(max_length=64, required=False, allow_null=True, allow_blank=True)

    class Meta:
        model = Product
        fields = ['id', 'nombre', 'barcode', 'category', 'proveedor', 'unidad',
                  'costo_promedio', 'precio_venta', 'stock_minimo', 'stock_actual',
                  'estado_stock', 'foto_url', 'archivado', 'creado', 'favorito']
        read_only_fields = ['id', 'stock_actual', 'archivado', 'creado', 'favorito']

    def validate_barcode(self, value):
        value = (value or '').strip() or None   # '' se guarda como NULL
        if value:
            validar_unico_en_negocio(self, Product, 'barcode', value, 'Ya existe un producto con este código.')
        return value

    def create(self, validated):
        # si no se indica, usa el mínimo por defecto del negocio (RF-09)
        validated.setdefault('stock_minimo', validated['business'].stock_minimo_defecto)
        return super().create(validated)

    def update(self, instance, validated):
        validated.pop('costo_promedio', None)   # solo lo cambian las compras (RN-05)
        return super().update(instance, validated)

    def to_representation(self, instance):
        data = super().to_representation(instance)
        request = self.context.get('request')
        if request and request.user.rol != User.Rol.OWNER:
            data.pop('costo_promedio', None)   # el operador no ve costos
        return data