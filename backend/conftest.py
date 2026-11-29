# backend/conftest.py
import pytest
from django.core.cache import cache
from rest_framework.test import APIClient
from apps.inventory.models import Product

from apps.users.models import Business, User


@pytest.fixture(autouse=True)
def limpiar_cache():
    cache.clear()   # evita que el límite de intentos afecte entre pruebas


@pytest.fixture
def api():
    return APIClient()


@pytest.fixture
def make_user(db):
    def _make(email, rol=User.Rol.OWNER, business=None):
        business = business or Business.objects.create(nombre=f'Negocio de {email}')
        return User.objects.create_user(
            username=email, email=email, password='clave-segura-123',
            business=business, rol=rol,
        )
    return _make


@pytest.fixture
def auth_client():
    def _client(user):
        client = APIClient()
        client.force_authenticate(user)
        return client
    return _client

@pytest.fixture
def make_product(db):
    def _make(business, **kw):
        datos = dict(nombre='Gaseosa 400ml', precio_venta=2500, costo_promedio=1800)
        datos.update(kw)
        return Product.objects.create(business=business, **datos)
    return _make