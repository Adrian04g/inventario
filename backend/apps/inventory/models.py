# apps/inventory/models.py
import uuid
from django.core.validators import MinValueValidator
from django.db import models
from django.db.models import Q


class Category(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    business = models.ForeignKey('users.Business', on_delete=models.CASCADE, related_name='categories')
    nombre = models.CharField(max_length=80)

    class Meta:
        ordering = ['nombre']
        constraints = [models.UniqueConstraint(fields=['business', 'nombre'], name='uniq_categoria_negocio')]

    def __str__(self):
        return self.nombre


class Supplier(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    business = models.ForeignKey('users.Business', on_delete=models.CASCADE, related_name='suppliers')
    nombre = models.CharField(max_length=120)
    telefono = models.CharField(max_length=30, blank=True)

    class Meta:
        ordering = ['nombre']
        constraints = [models.UniqueConstraint(fields=['business', 'nombre'], name='uniq_proveedor_negocio')]

    def __str__(self):
        return self.nombre


class Product(models.Model):
    class Unidad(models.TextChoices):
        UNIDAD = 'UND', 'Unidad'
        CAJA = 'CAJA', 'Caja'
        PAQUETE = 'PAQ', 'Paquete'
        KILO = 'KG', 'Kilo'
        LIBRA = 'LB', 'Libra'
        LITRO = 'L', 'Litro'

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    business = models.ForeignKey('users.Business', on_delete=models.CASCADE, related_name='products')
    category = models.ForeignKey(Category, null=True, blank=True, on_delete=models.SET_NULL, related_name='products')
    proveedor = models.ForeignKey(Supplier, null=True, blank=True, on_delete=models.SET_NULL, related_name='products')
    nombre = models.CharField(max_length=150)
    barcode = models.CharField(max_length=64, null=True, blank=True)
    unidad = models.CharField(max_length=5, choices=Unidad.choices, default=Unidad.UNIDAD)
    costo_promedio = models.DecimalField(max_digits=12, decimal_places=2, default=0, validators=[MinValueValidator(0)])
    precio_venta = models.DecimalField(max_digits=12, decimal_places=2, default=0, validators=[MinValueValidator(0)])
    stock_minimo = models.PositiveIntegerField(default=5)
    stock_actual = models.IntegerField(default=0)   # caché: solo lo cambian los movimientos (Paso 4)
    foto_url = models.URLField(blank=True)
    archivado = models.BooleanField(default=False)
    creado = models.DateTimeField(auto_now_add=True)
    favorito = models.BooleanField(default=False)

    class Meta:
        ordering = ['nombre']
        constraints = [
            models.UniqueConstraint(
                fields=['business', 'barcode'], condition=Q(barcode__isnull=False),
                name='uniq_barcode_negocio',
            ),
        ]
        indexes = [models.Index(fields=['business', 'archivado', 'nombre'])]

    @property
    def estado_stock(self):   # RN-05 y HU-02
        if self.stock_actual <= 0:
            return 'AGOTADO'
        if self.stock_actual <= self.stock_minimo:
            return 'BAJO'
        return 'OK'

    def __str__(self):
        return self.nombre