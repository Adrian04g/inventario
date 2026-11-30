# apps/users/tests/test_auth.py
from apps.users.models import User

REGISTRO = {'negocio': 'Tienda Rosa', 'nombre': 'Rosa',
            'email': 'rosa@correo.com', 'password': 'clave-segura-123'}


def test_registro_crea_negocio_y_propietario(api, db):
    r = api.post('/api/auth/register/', REGISTRO, format='json')
    assert r.status_code == 201
    assert r.data['user']['rol'] == 'OWNER'
    assert 'access' in r.data


def test_registro_rechaza_correo_repetido(api, make_user):
    make_user('rosa@correo.com')
    assert api.post('/api/auth/register/', REGISTRO, format='json').status_code == 400


def test_login_y_me(api, make_user):
    make_user('rosa@correo.com')
    r = api.post('/api/auth/login/',
                 {'username': 'rosa@correo.com', 'password': 'clave-segura-123'}, format='json')
    assert r.status_code == 200
    api.credentials(HTTP_AUTHORIZATION=f"Bearer {r.data['access']}")
    assert api.get('/api/auth/me/').data['email'] == 'rosa@correo.com'


def test_me_requiere_token(api):
    assert api.get('/api/auth/me/').status_code == 401


def test_operador_no_puede_listar_usuarios(auth_client, make_user):
    owner = make_user('a@x.com')
    op = make_user('b@x.com', rol=User.Rol.OPERATOR, business=owner.business)
    assert auth_client(op).get('/api/users/').status_code == 403


def test_propietario_crea_operador_en_su_negocio(auth_client, make_user):
    owner = make_user('a@x.com')
    r = auth_client(owner).post('/api/users/', {
        'email': 'op@x.com', 'first_name': 'Op', 'password': 'clave-segura-123',
    }, format='json')
    assert r.status_code == 201
    assert r.data['rol'] == 'OPERATOR'
    assert User.objects.get(username='op@x.com').business == owner.business


def test_no_se_ven_usuarios_de_otro_negocio(auth_client, make_user):
    a = make_user('a@x.com')
    make_user('b@x.com')   # otro negocio
    r = auth_client(a).get('/api/users/')
    assert [u['email'] for u in r.data['results']] == ['a@x.com']

def test_logout_invalida_el_refresh(api, make_user):
    make_user('rosa@correo.com')
    r = api.post('/api/auth/login/', {'username': 'rosa@correo.com', 'password': 'clave-segura-123'}, format='json')
    api.credentials(HTTP_AUTHORIZATION=f"Bearer {r.data['access']}")
    assert api.post('/api/auth/logout/', {'refresh': r.data['refresh']}, format='json').status_code == 204
    api.credentials()
    assert api.post('/api/auth/refresh/', {'refresh': r.data['refresh']}, format='json').status_code == 401