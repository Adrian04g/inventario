from datetime import timedelta

from django.utils import timezone

from apps.movements.models import InventoryMovement
from apps.movements.services import registrar_movimiento
from apps.users.models import User

UNDO = '/api/movements/undo/'


def entrada(owner, p, qty=5):
    m, _ = registrar_movimiento(business=owner.business, product_id=p.id, tipo='ENTRADA',
                                cantidad=qty, usuario=owner)
    return m


def test_deshacer_revierte_el_stock(auth_client, make_user, make_product):
    owner = make_user('a@x.com')
    p = make_product(owner.business)
    m = entrada(owner, p)
    r = auth_client(owner).post(UNDO, {'ids': [str(m.id)]}, format='json')
    assert r.data['undone'] == [str(m.id)]
    p.refresh_from_db()
    assert p.stock_actual == 0
    assert InventoryMovement.objects.filter(tipo='REVERSO', revierte_a=m).count() == 1


def test_deshacer_solo_lo_propio_una_vez_y_a_tiempo(auth_client, make_user, make_product):
    owner = make_user('a@x.com')
    op = make_user('b@x.com', rol=User.Rol.OPERATOR, business=owner.business)
    p = make_product(owner.business)
    m = entrada(owner, p)
    assert auth_client(op).post(UNDO, {'ids': [str(m.id)]}, format='json').data['rejected'][0]['code'] == 'NOT_YOURS'
    client = auth_client(owner)
    client.post(UNDO, {'ids': [str(m.id)]}, format='json')
    assert client.post(UNDO, {'ids': [str(m.id)]}, format='json').data['rejected'][0]['code'] == 'ALREADY_UNDONE'
    viejo = entrada(owner, p, 3)
    InventoryMovement.objects.filter(pk=viejo.pk).update(recibido=timezone.now() - timedelta(minutes=10))
    assert client.post(UNDO, {'ids': [str(viejo.id)]}, format='json').data['rejected'][0]['code'] == 'TOO_LATE'


def test_no_se_deshacen_compras_ni_registros_ajenos(auth_client, make_user, make_product):
    a, b = make_user('a@x.com'), make_user('b@x.com')
    pa = make_product(a.business)
    client = auth_client(a)
    compra = client.post('/api/purchases/', {'items': [
        {'product': str(pa.id), 'cantidad': 2, 'costo_unitario': '100'}]}, format='json').data
    de_compra = InventoryMovement.objects.get(purchase_id=compra['id'])
    assert client.post(UNDO, {'ids': [str(de_compra.id)]}, format='json').data['rejected'][0]['code'] == 'NOT_UNDOABLE'
    ajeno = entrada(a, pa)
    assert auth_client(b).post(UNDO, {'ids': [str(ajeno.id)]}, format='json').data['rejected'][0]['code'] == 'NOT_FOUND'