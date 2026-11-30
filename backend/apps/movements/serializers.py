# apps/movements/serializers.py
from datetime import timedelta

from django.utils import timezone
from rest_framework import serializers

from apps.common.fields import BusinessPrimaryKeyField
from apps.inventory.models import Product, Supplier
from apps.users.models import User
from .models import InventoryMovement, Purchase, PurchaseItem


def validar_fecha_no_futura(value):
    if value > timezone.now() + timedelta(days=1):
        raise serializers.ValidationError('La fecha no puede estar en el futuro.')
    return value


# ---------- lote offline (contrato de la sección 3.5 / 8.5) ----------
class MovementItemSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    productId = serializers.UUIDField(source='product_id')
    type = serializers.ChoiceField(choices=['ENTRADA', 'SALIDA'], source='tipo')   # no AJUSTE ni REVERSO
    quantity = serializers.IntegerField(min_value=1, max_value=100000, source='cantidad')
    unitCost = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=0,
                                        required=False, allow_null=True, source='costo_unitario')
    createdAt = serializers.DateTimeField(source='fecha')


class BatchMovementSerializer(serializers.Serializer):
    movements = MovementItemSerializer(many=True, allow_empty=False, max_length=100)


# ---------- lectura de movimientos ----------
class MovementSerializer(serializers.ModelSerializer):
    producto = serializers.CharField(source='product.nombre', read_only=True)
    registrado_por = serializers.CharField(source='creado_por.first_name', read_only=True)

    class Meta:
        model = InventoryMovement
        fields = ['id', 'product', 'producto', 'tipo', 'cantidad', 'costo_unitario',
                  'motivo', 'purchase', 'fecha', 'recibido', 'registrado_por']

    def to_representation(self, instance):
        data = super().to_representation(instance)
        request = self.context.get('request')
        if request and request.user.rol != User.Rol.OWNER:
            data.pop('costo_unitario', None)
        return data


class AdjustSerializer(serializers.Serializer):
    product = BusinessPrimaryKeyField(queryset=Product.objects.all())
    cantidad = serializers.IntegerField()   # con signo: +10 suma, -3 resta
    motivo = serializers.CharField(max_length=255)

    def validate_cantidad(self, value):
        if value == 0:
            raise serializers.ValidationError('La cantidad no puede ser cero.')
        return value


# ---------- compras ----------
class PurchaseItemInputSerializer(serializers.Serializer):
    product = BusinessPrimaryKeyField(queryset=Product.objects.filter(archivado=False))
    cantidad = serializers.IntegerField(min_value=1, max_value=100000)
    costo_unitario = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=0)


class PurchaseCreateSerializer(serializers.Serializer):
    id = serializers.UUIDField(required=False)   # lo genera el cliente: reintentos idempotentes
    supplier = BusinessPrimaryKeyField(queryset=Supplier.objects.all(), required=False, allow_null=True)
    fecha = serializers.DateTimeField(required=False, validators=[validar_fecha_no_futura])
    nota = serializers.CharField(max_length=255, required=False, allow_blank=True, default='')
    items = PurchaseItemInputSerializer(many=True, allow_empty=False, max_length=100)

    def validate_items(self, items):
        ids = [i['product'].pk for i in items]
        if len(ids) != len(set(ids)):
            raise serializers.ValidationError('Hay productos repetidos; suma sus cantidades en una sola línea.')
        return items


class PurchaseItemSerializer(serializers.ModelSerializer):
    producto = serializers.CharField(source='product.nombre', read_only=True)
    subtotal = serializers.SerializerMethodField()

    class Meta:
        model = PurchaseItem
        fields = ['id', 'product', 'producto', 'cantidad', 'costo_unitario', 'subtotal']

    def get_subtotal(self, obj):
        return str(obj.cantidad * obj.costo_unitario)


class PurchaseSerializer(serializers.ModelSerializer):
    items = PurchaseItemSerializer(many=True, read_only=True)
    proveedor = serializers.CharField(source='supplier.nombre', read_only=True, default=None)
    registrada_por = serializers.CharField(source='creado_por.first_name', read_only=True)

    class Meta:
        model = Purchase
        fields = ['id', 'supplier', 'proveedor', 'fecha', 'total', 'nota', 'estado',
                  'registrada_por', 'anulada_en', 'items']

class UndoSerializer(serializers.Serializer):
    ids = serializers.ListField(child=serializers.UUIDField(), allow_empty=False, max_length=100)