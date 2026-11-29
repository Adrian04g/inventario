# apps/movements/tests/test_purchases.py
import uuid
from decimal import Decimal

from apps.movements.models import InventoryMovement, Purchase
from apps.users.models import User


def cuerpo(producto, cantidad=10, costo='2000', **extra):
    return {'items': [{'product': str(producto.id), 'cantidad': cantidad, 'costo_unitario': costo}], **extra}


def test_compra_actualiza_stock_costo_y_total(auth_client, make_user, make_product):
    owner = make_user('a@x.com')
    p = make_product(owner.business, stock_actual=10, costo_promedio=Decimal('1000'))
    r = auth_client(owner).post('/api/purchases/', cuerpo(p, 10, '2000'), format='json')
    assert r.status_code == 201
    assert Decimal(r.data['total']) == Decimal('20000')
    p.refresh_from_db()
    assert p.stock_actual == 20
    assert p.costo_promedio == Decimal('1500.00')
    assert InventoryMovement.objects.filter(purchase_id=r.data['id'], tipo='ENTRADA').count() == 1


def test_compra_es_idempotente_por_id(auth_client, make_user, make_product):
    owner = make_user('a@x.com')
    p = make_product(owner.business)
    client = auth_client(owner)
    body = cuerpo(p, id=str(uuid.uuid4()))
    assert client.post('/api/purchases/', body, format='json').status_code == 201
    assert client.post('/api/purchases/', body, format='json').status_code == 200
    p.refresh_from_db()
    assert Purchase.objects.count() == 1 and p.stock_actual == 10


def test_compra_rechaza_producto_de_otro_negocio(auth_client, make_user, make_product):
    a, b = make_user('a@x.com'), make_user('b@x.com')
    ajeno = make_product(b.business)
    assert auth_client(a).post('/api/purchases/', cuerpo(ajeno), format='json').status_code == 400


def test_compra_rechaza_productos_repetidos(auth_client, make_user, make_product):
    owner = make_user('a@x.com')
    p = make_product(owner.business)
    item = {'product': str(p.id), 'cantidad': 1, 'costo_unitario': '10'}
    r = auth_client(owner).post('/api/purchases/', {'items': [item, item]}, format='json')
    assert r.status_code == 400


def test_operador_no_registra_compras_detalladas(auth_client, make_user, make_product):
    owner = make_user('a@x.com')
    op = make_user('b@x.com', rol=User.Rol.OPERATOR, business=owner.business)
    p = make_product(owner.business)
    assert auth_client(op).post('/api/purchases/', cuerpo(p), format='json').status_code == 403


def test_anular_compra_revierte_y_no_borra(auth_client, make_user, make_product):
    owner = make_user('a@x.com')
    p = make_product(owner.business)
    client = auth_client(owner)
    compra = client.post('/api/purchases/', cuerpo(p, 10), format='json').data
    r = client.post(f"/api/purchases/{compra['id']}/void/", {'motivo': 'Error de digitación'}, format='json')
    assert r.status_code == 200 and r.data['estado'] == 'ANULADA'
    p.refresh_from_db()
    assert p.stock_actual == 0
    assert InventoryMovement.objects.filter(tipo='REVERSO').count() == 1
    assert client.post(f"/api/purchases/{compra['id']}/void/").status_code == 409   # no se anula dos veces
    assert client.get(f"/api/purchases/{compra['id']}/").status_code == 200          # sigue en el historial