# apps/inventory/tests/test_products.py  (agrega __init__.py en tests/)
import pytest
from apps.inventory.models import Category, Product
from apps.users.models import User
from apps.movements.services import registrar_movimiento


def crear_producto(business, **kw):
    datos = dict(nombre='Gaseosa 400ml', precio_venta=2500, costo_promedio=1800)
    datos.update(kw)
    return Product.objects.create(business=business, **datos)


def test_propietario_crea_producto_con_valores_por_defecto(auth_client, make_user):
    owner = make_user('a@x.com')
    r = auth_client(owner).post('/api/products/', {
        'nombre': 'Arroz 500g', 'precio_venta': '3200', 'costo_promedio': '2500',
        'stock_actual': 99,   # debe ignorarse (RN-01)
    }, format='json')
    assert r.status_code == 201
    assert r.data['stock_minimo'] == owner.business.stock_minimo_defecto
    assert r.data['stock_actual'] == 0
    assert r.data['estado_stock'] == 'AGOTADO'


def test_operador_lee_pero_no_crea_y_no_ve_costos(auth_client, make_user):
    owner = make_user('a@x.com')
    op = make_user('b@x.com', rol=User.Rol.OPERATOR, business=owner.business)
    crear_producto(owner.business)
    client = auth_client(op)
    r = client.get('/api/products/')
    assert r.status_code == 200
    assert 'costo_promedio' not in r.data['results'][0]
    assert client.post('/api/products/', {'nombre': 'X'}, format='json').status_code == 403


def test_aislamiento_entre_negocios(auth_client, make_user):
    a, b = make_user('a@x.com'), make_user('b@x.com')
    p = crear_producto(b.business)
    assert auth_client(a).get('/api/products/').data['results'] == []
    assert auth_client(a).get(f'/api/products/{p.id}/').status_code == 404


def test_no_acepta_categoria_de_otro_negocio(auth_client, make_user):
    a, b = make_user('a@x.com'), make_user('b@x.com')
    ajena = Category.objects.create(business=b.business, nombre='Ajena')
    r = auth_client(a).post('/api/products/', {'nombre': 'X', 'category': str(ajena.id)}, format='json')
    assert r.status_code == 400


def test_barcode_unico_por_negocio(auth_client, make_user):
    a, b = make_user('a@x.com'), make_user('b@x.com')
    crear_producto(a.business, barcode='7701234')
    assert auth_client(a).post('/api/products/', {'nombre': 'Otro', 'barcode': '7701234'}, format='json').status_code == 400
    assert auth_client(b).post('/api/products/', {'nombre': 'Otro', 'barcode': '7701234'}, format='json').status_code == 201


def test_archivar_oculta_del_listado_y_no_se_borra(auth_client, make_user):
    owner = make_user('a@x.com')
    p = crear_producto(owner.business)
    client = auth_client(owner)
    assert client.post(f'/api/products/{p.id}/archive/').status_code == 200
    assert client.get('/api/products/').data['results'] == []
    assert len(client.get('/api/products/?archivado=true').data['results']) == 1
    assert client.delete(f'/api/products/{p.id}/').status_code == 405


def test_busqueda_y_filtro_por_estado(auth_client, make_user):
    owner = make_user('a@x.com')
    crear_producto(owner.business, nombre='Arroz', stock_actual=20, stock_minimo=5)
    crear_producto(owner.business, nombre='Aceite', stock_actual=3, stock_minimo=5)
    crear_producto(owner.business, nombre='Azúcar', stock_actual=0, stock_minimo=5)
    client = auth_client(owner)
    assert len(client.get('/api/products/?search=arr').data['results']) == 1
    assert [p['nombre'] for p in client.get('/api/products/?estado_stock=BAJO').data['results']] == ['Aceite']
    assert [p['nombre'] for p in client.get('/api/products/?estado_stock=AGOTADO').data['results']] == ['Azúcar']

def test_quick_ordena_favoritos_recientes_y_relleno(auth_client, make_user):
    owner = make_user('a@x.com')
    crear_producto(owner.business, nombre='Zeta favorito', favorito=True)
    reciente = crear_producto(owner.business, nombre='Yoyo reciente')
    crear_producto(owner.business, nombre='Alfa')
    crear_producto(owner.business, nombre='Beta archivado', archivado=True)
    registrar_movimiento(business=owner.business, product_id=reciente.id, tipo='ENTRADA',
                         cantidad=1, usuario=owner)
    r = auth_client(owner).get('/api/products/quick/')
    assert [p['nombre'] for p in r.data] == ['Zeta favorito', 'Yoyo reciente', 'Alfa']


def test_operador_puede_marcar_favoritos(auth_client, make_user):
    owner = make_user('a@x.com')
    op = make_user('b@x.com', rol=User.Rol.OPERATOR, business=owner.business)
    p = crear_producto(owner.business)
    r = auth_client(op).post(f'/api/products/{p.id}/favorite/')
    assert r.status_code == 200 and r.data['favorito'] is True