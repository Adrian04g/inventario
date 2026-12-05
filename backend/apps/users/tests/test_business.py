import pytest
from django.urls import reverse
from apps.users.models import Business, User


@pytest.mark.django_db
def test_usuario_pertenece_a_un_negocio():
    negocio = Business.objects.create(nombre='Tienda Doña Rosa')
    user = User.objects.create_user(
        username='rosa', password='clave-segura-123',
        business=negocio, rol=User.Rol.OWNER,
    )
    assert user.business == negocio


@pytest.mark.django_db
def test_admin_puede_registrar_negocio(admin_client):
    response = admin_client.post(reverse('admin:users_business_add'), {
        'nombre': 'Tienda Admin',
        'moneda': 'COP',
        'stock_minimo_defecto': 5,
        '_save': 'Guardar',
    })

    assert response.status_code == 302
    assert Business.objects.filter(nombre='Tienda Admin').exists()
