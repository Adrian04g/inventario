from decimal import Decimal
from datetime import timedelta

from django.utils import timezone

from apps.inventory.models import Product
from apps.movements.models import InventoryMovement, Purchase
from apps.users.models import User


def test_dashboard_summary_is_scoped_and_aggregates_business_data(
    auth_client, make_user, make_product
):
    owner = make_user('owner@example.com')
    low = make_product(
        owner.business,
        nombre='Arroz',
        stock_actual=3,
        stock_minimo=5,
        costo_promedio=Decimal('1800.00'),
    )
    make_product(owner.business, nombre='Agotado', stock_actual=0, stock_minimo=2)
    make_product(owner.business, nombre='Suficiente', stock_actual=8, stock_minimo=5)
    make_product(owner.business, nombre='Archivado', stock_actual=0, archivado=True)

    now = timezone.now()
    Purchase.objects.create(
        business=owner.business,
        fecha=now,
        total=Decimal('23500.00'),
        creado_por=owner,
    )
    Purchase.objects.create(
        business=owner.business,
        fecha=now,
        total=Decimal('9000.00'),
        estado=Purchase.Estado.ANULADA,
        creado_por=owner,
    )
    Purchase.objects.create(
        business=owner.business,
        fecha=now.replace(day=1) - timedelta(days=1),
        total=Decimal('12000.00'),
        creado_por=owner,
    )
    InventoryMovement.objects.create(
        id='00000000-0000-4000-8000-000000000001',
        business=owner.business,
        product=low,
        tipo=InventoryMovement.Tipo.SALIDA,
        cantidad=-1,
        creado_por=owner,
        fecha=now,
    )

    other_owner = make_user('other@example.com')
    make_product(other_owner.business, nombre='Producto de otro negocio', stock_actual=0)
    Purchase.objects.create(
        business=other_owner.business,
        fecha=now,
        total=Decimal('500000.00'),
        creado_por=other_owner,
    )

    response = auth_client(owner).get('/api/dashboard/summary/')

    assert response.status_code == 200
    assert response.data['inventory_value'] == '19800.00'
    assert response.data['low_stock_count'] == 2
    assert response.data['monthly_purchases_total'] == '23500.00'
    assert response.data['monthly_purchases_count'] == 1
    assert len(response.data['purchase_trend']) == 6
    assert response.data['purchase_trend'][-1]['total'] == '23500.00'
    assert [item['nombre'] for item in response.data['low_stock_products']] == [
        'Agotado',
        'Arroz',
    ]
    assert response.data['recent_movements'][0]['producto'] == 'Arroz'


def test_dashboard_requires_authenticated_business_member(api, make_user):
    assert api.get('/api/dashboard/summary/').status_code == 401

    owner = make_user('owner@example.com')
    operator = make_user(
        'operator@example.com',
        rol=User.Rol.OPERATOR,
        business=owner.business,
    )
    api.force_authenticate(user=operator)
    assert api.get('/api/dashboard/summary/').status_code == 403
