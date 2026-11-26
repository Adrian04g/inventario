from django.test import TestCase

# Create your tests here.
import pytest
from apps.users.models import Business, User


@pytest.mark.django_db
def test_usuario_pertenece_a_un_negocio():
    negocio = Business.objects.create(nombre='Tienda Doña Rosa')
    user = User.objects.create_user(
        username='rosa', password='clave-segura-123',
        business=negocio, rol=User.Rol.OWNER,
    )
    assert user.business == negocio