# apps/movements/models.py
import uuid
from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models
from django.db.models import Q


class Purchase(models.Model):
    class Estado(models.TextChoices):
        ACTIVA = 'ACTIVA', 'Activa'
        ANULADA = 'ANULADA', 'Anulada'

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    business = models.ForeignKey('users.Business', on_delete=models.CASCADE, related_name='purchases')
    supplier = models.ForeignKey('inventory.Supplier', null=True, blank=True,
                                 on_delete=models.SET_NULL, related_name='purchases')
    fecha = models.DateTimeField()
    total = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    nota = models.CharField(max_length=255, blank=True)
    estado = models.CharField(max_length=10, choices=Estado.choices, default=Estado.ACTIVA)
    creado_por = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name='+')
    creado = models.DateTimeField(auto_now_add=True)
    anulada_en = models.DateTimeField(null=True, blank=True)
    anulada_por = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True,
                                    on_delete=models.PROTECT, related_name='+')

    class Meta:
        ordering = ['-fecha', '-creado']
        indexes = [models.Index(fields=['business', '-fecha'])]


class PurchaseItem(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    purchase = models.ForeignKey(Purchase, on_delete=models.CASCADE, related_name='items')
    product = models.ForeignKey('inventory.Product', on_delete=models.PROTECT, related_name='+')
    cantidad = models.PositiveIntegerField(validators=[MinValueValidator(1)])
    costo_unitario = models.DecimalField(max_digits=12, decimal_places=2, validators=[MinValueValidator(0)])


class InventoryMovement(models.Model):
    class Tipo(models.TextChoices):
        ENTRADA = 'ENTRADA', 'Entrada'
        SALIDA = 'SALIDA', 'Salida'
        AJUSTE = 'AJUSTE', 'Ajuste'
        REVERSO = 'REVERSO', 'Reverso'

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)  # lo genera el cliente (RN-07)
    business = models.ForeignKey('users.Business', on_delete=models.CASCADE, related_name='movements')
    product = models.ForeignKey('inventory.Product', on_delete=models.PROTECT, related_name='movements')
    tipo = models.CharField(max_length=10, choices=Tipo.choices)
    cantidad = models.IntegerField()   # CON SIGNO: la salida es negativa
    costo_unitario = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    motivo = models.CharField(max_length=255, blank=True)
    purchase = models.ForeignKey(Purchase, null=True, blank=True, on_delete=models.PROTECT,
                                 related_name='movimientos')
    revierte_a = models.OneToOneField('self', null=True, blank=True, on_delete=models.PROTECT,
                                      related_name='reverso')   # un movimiento se revierte una sola vez
    creado_por = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name='+')
    fecha = models.DateTimeField()                      # cuándo ocurrió (reloj del cliente)
    recibido = models.DateTimeField(auto_now_add=True)  # cuándo llegó al servidor

    class Meta:
        ordering = ['-fecha', '-recibido']
        indexes = [
            models.Index(fields=['business', 'product', '-fecha']),
            models.Index(fields=['business', '-fecha']),
        ]
        constraints = [
            models.CheckConstraint(condition=~Q(cantidad=0), name='mov_cantidad_no_cero'),
            models.CheckConstraint(
                condition=(Q(tipo='ENTRADA', cantidad__gt=0) | Q(tipo='SALIDA', cantidad__lt=0)
                           | Q(tipo__in=['AJUSTE', 'REVERSO'])),
                name='mov_signo_segun_tipo',
            ),
        ]

    def save(self, *args, **kwargs):
        if not self._state.adding:
            raise ValueError('Los movimientos son inmutables (RN-02).')
        super().save(*args, **kwargs)

    def delete(self, *args, **kwargs):
        raise ValueError('Los movimientos no se borran (RN-02).')