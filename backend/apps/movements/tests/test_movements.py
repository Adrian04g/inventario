# apps/movements/tests/test_movements.py
import uuid
from io import StringIO

import pytest
from django.core.management import call_command
from django.db.models import Sum
from django.utils import timezone

from apps.movements.models import InventoryMovement
from apps.movements.services import registrar_movimiento
from apps.users.models import User

BATCH = '/api/movements/batch/'


def mov(p, tipo='ENTRADA', qty=5, id=None):
    return {'id': str(id or uuid.uuid4()), 'productId': str(p.id), 'type': tipo,
            'quantity': qty, 'createdAt': timezone.now().isoformat()}


def lote(*items):
    return {'movements': list(items)}


def test_lote_actualiza_stock_y_es_idempotente(auth_client, make_user, make_product):
    owner = make_user('a@x.com')
    p = make_product(owner.business)
    client = auth_client(owner)
    cuerpo = lote(mov(p, qty=5))
    r1 = client.post(BATCH, cuerpo, format='json')
    r2 = client.post(BATCH, cuerpo, format='json')   # reintento del mismo lote
    assert r1.data['accepted'] == r2.data['accepted'] and len(r1.data['accepted']) == 1
    p.refresh_from_db()
    assert p.stock_actual == 5
    assert InventoryMovement.objects.count() == 1


def test_lote_no_toca_productos_de_otro_negocio(auth_client, make_user, make_product):
    a, b = make_user('a@x.com'), make_user('b@x.com')
    ajeno = make_product(b.business)
    r = auth_client(a).post(BATCH, lote(mov(ajeno)), format='json')
    assert r.data['accepted'] == []
    assert r.data['rejected'][0]['code'] == 'PRODUCT_NOT_FOUND'
    ajeno.refresh_from_db()
    assert ajeno.stock_actual == 0 and InventoryMovement.objects.count() == 0


def test_uuid_usado_por_otro_negocio_se_rechaza(auth_client, make_user, make_product):
    a, b = make_user('a@x.com'), make_user('b@x.com')
    pa, pb = make_product(a.business), make_product(b.business)
    m = mov(pa)
    auth_client(a).post(BATCH, lote(m), format='json')
    r = auth_client(b).post(BATCH, lote({**m, 'productId': str(pb.id)}), format='json')
    assert r.data['rejected'][0]['code'] == 'ID_CONFLICT'
    pb.refresh_from_db()
    assert pb.stock_actual == 0
    assert InventoryMovement.objects.get(pk=m['id']).business == a.business


def test_un_item_malo_no_tumba_el_lote(auth_client, make_user, make_product):
    a, b = make_user('a@x.com'), make_user('b@x.com')
    p, ajeno = make_product(a.business), make_product(b.business)
    r = auth_client(a).post(BATCH, lote(mov(p), mov(ajeno)), format='json')
    assert len(r.data['accepted']) == 1 and len(r.data['rejected']) == 1
    p.refresh_from_db()
    assert p.stock_actual == 5


def test_operador_solo_envia_entradas_y_salidas(auth_client, make_user, make_product):
    owner = make_user('a@x.com')
    op = make_user('b@x.com', rol=User.Rol.OPERATOR, business=owner.business)
    p = make_product(owner.business)
    client = auth_client(op)
    assert client.post(BATCH, lote(mov(p, 'ENTRADA')), format='json').status_code == 200
    assert client.post(BATCH, lote(mov(p, 'AJUSTE')), format='json').status_code == 400
    assert client.post(BATCH, lote(mov(p, 'REVERSO')), format='json').status_code == 400


def test_salida_que_deja_stock_negativo_se_acepta_con_advertencia(auth_client, make_user, make_product):
    owner = make_user('a@x.com')
    p = make_product(owner.business)   # stock 0
    r = auth_client(owner).post(BATCH, lote(mov(p, 'SALIDA', 3)), format='json')
    assert len(r.data['accepted']) == 1
    assert r.data['warnings'] == [{'productId': str(p.id), 'stock': -3}]
    p.refresh_from_db()
    assert p.stock_actual == -3


def test_lote_rechaza_fechas_futuras_y_lotes_enormes(auth_client, make_user, make_product):
    owner = make_user('a@x.com')
    p = make_product(owner.business)
    futuro = {**mov(p), 'createdAt': (timezone.now() + timezone.timedelta(days=30)).isoformat()}
    r = auth_client(owner).post(BATCH, lote(futuro), format='json')
    assert r.data['rejected'][0]['code'] == 'INVALID_DATE'
    grande = lote(*[mov(p) for _ in range(101)])
    assert auth_client(owner).post(BATCH, grande, format='json').status_code == 400


def test_ajuste_solo_propietario_y_con_motivo(auth_client, make_user, make_product):
    owner = make_user('a@x.com')
    op = make_user('b@x.com', rol=User.Rol.OPERATOR, business=owner.business)
    p = make_product(owner.business)
    cuerpo = {'product': str(p.id), 'cantidad': 20, 'motivo': 'Inventario inicial'}
    assert auth_client(op).post('/api/movements/adjust/', cuerpo, format='json').status_code == 403
    assert auth_client(owner).post('/api/movements/adjust/', {**cuerpo, 'motivo': ''}, format='json').status_code == 400
    assert auth_client(owner).post('/api/movements/adjust/', cuerpo, format='json').status_code == 201
    p.refresh_from_db()
    assert p.stock_actual == 20


def test_movimientos_son_inmutables(make_user, make_product):
    owner = make_user('a@x.com')
    p = make_product(owner.business)
    m, _ = registrar_movimiento(business=owner.business, product_id=p.id, tipo='ENTRADA',
                                cantidad=3, usuario=owner)
    with pytest.raises(ValueError):
        m.save()
    with pytest.raises(ValueError):
        m.delete()


def test_stock_siempre_es_la_suma_de_los_movimientos(auth_client, make_user, make_product):
    owner = make_user('a@x.com')
    p = make_product(owner.business)
    client = auth_client(owner)
    client.post('/api/movements/adjust/', {'product': str(p.id), 'cantidad': 30, 'motivo': 'Inicial'}, format='json')
    client.post(BATCH, lote(mov(p, 'ENTRADA', 12), mov(p, 'SALIDA', 7)), format='json')
    compra = client.post('/api/purchases/', {'items': [
        {'product': str(p.id), 'cantidad': 5, 'costo_unitario': '100'}]}, format='json').data
    client.post(f"/api/purchases/{compra['id']}/void/")
    p.refresh_from_db()
    suma = InventoryMovement.objects.filter(product=p).aggregate(s=Sum('cantidad'))['s']
    assert p.stock_actual == suma == 35


def test_reconciliar_stock_detecta_y_corrige_diferencias(make_user, make_product):
    owner = make_user('a@x.com')
    p = make_product(owner.business)
    registrar_movimiento(
        business=owner.business, product_id=p.id, tipo='ENTRADA',
        cantidad=5, usuario=owner,
    )
    p.refresh_from_db()
    p.stock_actual = 99
    p.save(update_fields=['stock_actual'])

    salida = StringIO()
    call_command('reconciliar_stock', stdout=salida)

    assert str(p.id) in salida.getvalue()
    assert 'stock_actual=99' in salida.getvalue()
    assert 'suma_movimientos=5' in salida.getvalue()
    p.refresh_from_db()
    assert p.stock_actual == 99

    call_command('reconciliar_stock', '--corregir', stdout=StringIO())
    p.refresh_from_db()
    assert p.stock_actual == 5
