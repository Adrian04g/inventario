# apps/movements/services.py
import uuid
from datetime import timedelta
from decimal import Decimal

from django.db import IntegrityError, transaction
from django.utils import timezone

from apps.inventory.models import Product
from .domain import costo_promedio_ponderado
from .models import InventoryMovement, Purchase, PurchaseItem

Tipo = InventoryMovement.Tipo


class DomainError(Exception):
    def __init__(self, code, detail):
        super().__init__(detail)
        self.code = code
        self.detail = detail


@transaction.atomic
def registrar_movimiento(*, business, product_id, tipo, cantidad, usuario, fecha=None,
                         costo_unitario=None, motivo='', purchase=None, revierte_a=None, id=None):
    """Única puerta de escritura del stock. `cantidad` va CON signo."""
    try:
        # bloquea la fila: dos registros simultáneos del mismo producto se hacen en fila
        producto = Product.objects.select_for_update().get(pk=product_id, business=business)
    except Product.DoesNotExist:
        raise DomainError('PRODUCT_NOT_FOUND', 'El producto no existe.')
    if producto.archivado and tipo != Tipo.REVERSO:   # RN-03
        raise DomainError('PRODUCT_ARCHIVED', 'El producto está archivado.')

    if tipo == Tipo.ENTRADA and costo_unitario is not None:
        producto.costo_promedio = costo_promedio_ponderado(
            producto.stock_actual, producto.costo_promedio, cantidad, costo_unitario)

    movimiento = InventoryMovement.objects.create(
        id=id or uuid.uuid4(), business=business, product=producto, tipo=tipo,
        cantidad=cantidad, costo_unitario=costo_unitario, motivo=motivo,
        purchase=purchase, revierte_a=revierte_a, creado_por=usuario,
        fecha=fecha or timezone.now(),
    )
    producto.stock_actual += cantidad
    producto.save(update_fields=['stock_actual', 'costo_promedio'])
    return movimiento, producto


@transaction.atomic
def crear_compra(*, business, usuario, items, fecha, supplier=None, nota='', id=None):
    compra = Purchase.objects.create(
        id=id or uuid.uuid4(), business=business, supplier=supplier,
        fecha=fecha, nota=nota, creado_por=usuario,
    )
    total = Decimal('0')
    # orden fijo por producto: evita interbloqueos entre compras simultáneas
    for it in sorted(items, key=lambda i: i['product'].pk):
        PurchaseItem.objects.create(purchase=compra, product=it['product'],
                                    cantidad=it['cantidad'], costo_unitario=it['costo_unitario'])
        registrar_movimiento(
            business=business, product_id=it['product'].pk, tipo=Tipo.ENTRADA,
            cantidad=it['cantidad'], costo_unitario=it['costo_unitario'],
            usuario=usuario, fecha=fecha, purchase=compra,
        )
        total += it['cantidad'] * it['costo_unitario']
    compra.total = total
    compra.save(update_fields=['total'])
    return compra


@transaction.atomic
def anular_compra(*, compra_id, business, usuario, motivo=''):
    try:
        compra = Purchase.objects.select_for_update().get(pk=compra_id, business=business)
    except Purchase.DoesNotExist:
        raise DomainError('NOT_FOUND', 'La compra no existe.')
    if compra.estado == Purchase.Estado.ANULADA:
        raise DomainError('ALREADY_VOIDED', 'La compra ya está anulada.')

    for m in compra.movimientos.filter(tipo=Tipo.ENTRADA).order_by('product_id'):
        registrar_movimiento(
            business=business, product_id=m.product_id, tipo=Tipo.REVERSO,
            cantidad=-m.cantidad, usuario=usuario, purchase=compra, revierte_a=m,
            motivo=motivo or 'Anulación de compra',
        )
    compra.estado = Purchase.Estado.ANULADA
    compra.anulada_en = timezone.now()
    compra.anulada_por = usuario
    compra.save(update_fields=['estado', 'anulada_en', 'anulada_por'])
    return compra


def ajustar_stock(*, business, usuario, product_id, cantidad, motivo):
    return registrar_movimiento(business=business, product_id=product_id, tipo=Tipo.AJUSTE,
                                cantidad=cantidad, motivo=motivo, usuario=usuario)


def procesar_lote(*, business, usuario, items):
    """Idempotente. Cada ítem va en su propia transacción: uno malo no tumba a los demás."""
    aceptados, rechazados, advertencias = [], [], {}
    limite_futuro = timezone.now() + timedelta(days=1)

    for it in items:
        mov_id = str(it['id'])
        try:
            with transaction.atomic():
                dueno = (InventoryMovement.objects.filter(pk=it['id'])
                         .values_list('business_id', flat=True).first())
                if dueno is not None:
                    if dueno == business.id:
                        aceptados.append(mov_id)   # reintento: ya estaba guardado
                        continue
                    raise DomainError('ID_CONFLICT', 'Identificador no válido.')
                if it['fecha'] > limite_futuro:
                    raise DomainError('INVALID_DATE', 'La fecha está en el futuro.')

                es_entrada = it['tipo'] == Tipo.ENTRADA
                _, producto = registrar_movimiento(
                    id=it['id'], business=business, usuario=usuario,
                    product_id=it['product_id'], tipo=it['tipo'], fecha=it['fecha'],
                    cantidad=it['cantidad'] if es_entrada else -it['cantidad'],
                    costo_unitario=it.get('costo_unitario') if es_entrada else None,
                )
            aceptados.append(mov_id)
            if producto.stock_actual < 0:   # RN-04: advertencia, no bloqueo
                advertencias[str(producto.id)] = producto.stock_actual
        except DomainError as e:
            rechazados.append({'id': mov_id, 'code': e.code, 'detail': e.detail})
        except IntegrityError:
            # dos reintentos simultáneos del mismo UUID: gana uno, el otro cuenta como duplicado
            if InventoryMovement.objects.filter(pk=it['id'], business=business).exists():
                aceptados.append(mov_id)
            else:
                rechazados.append({'id': mov_id, 'code': 'INTEGRITY_ERROR',
                                   'detail': 'No se pudo guardar el registro.'})

    return aceptados, rechazados, [{'productId': k, 'stock': v} for k, v in advertencias.items()]

UNDO_WINDOW = timedelta(minutes=2)   # la app ofrece 10 s; el servidor da margen por si la red es lenta

def deshacer_movimientos(*, business, usuario, ids):
    revertidos, rechazados = [], []
    ahora = timezone.now()
    for mov_id in ids:
        try:
            with transaction.atomic():
                m = (InventoryMovement.objects.select_for_update()
                     .filter(pk=mov_id, business=business).first())
                if m is None:
                    raise DomainError('NOT_FOUND', 'El registro no existe.')
                if m.creado_por_id != usuario.id:
                    raise DomainError('NOT_YOURS', 'Solo puedes deshacer lo que registraste tú.')
                if m.tipo not in (Tipo.ENTRADA, Tipo.SALIDA) or m.purchase_id:
                    raise DomainError('NOT_UNDOABLE', 'Este registro no se puede deshacer.')
                if ahora - m.recibido > UNDO_WINDOW:
                    raise DomainError('TOO_LATE', 'Ya pasó el tiempo para deshacer.')
                if InventoryMovement.objects.filter(revierte_a=m).exists():
                    raise DomainError('ALREADY_UNDONE', 'Este registro ya se deshizo.')
                registrar_movimiento(
                    business=business, product_id=m.product_id, tipo=Tipo.REVERSO,
                    cantidad=-m.cantidad, usuario=usuario, revierte_a=m,
                    motivo='Deshacer', fecha=ahora,
                )
            revertidos.append(str(mov_id))
        except DomainError as e:
            rechazados.append({'id': str(mov_id), 'code': e.code, 'detail': e.detail})
    return revertidos, rechazados