# apps/common/permissions.py
from rest_framework.permissions import BasePermission, SAFE_METHODS
from apps.users.models import User


class HasBusiness(BasePermission):
    """Usuario autenticado que pertenece a un negocio."""
    def has_permission(self, request, view):
        u = request.user
        return bool(u and u.is_authenticated and u.business_id)


class IsOwner(BasePermission):
    message = 'Solo el propietario puede hacer esto.'

    def has_permission(self, request, view):
        u = request.user
        return bool(u and u.is_authenticated and u.business_id and u.rol == User.Rol.OWNER)

class IsOwnerOrReadOnly(BasePermission):
    """Todos los del negocio leen; solo el propietario escribe."""
    message = 'Solo el propietario puede modificar esto.'

    def has_permission(self, request, view):
        u = request.user
        if not (u and u.is_authenticated and u.business_id):
            return False
        return request.method in SAFE_METHODS or u.rol == User.Rol.OWNER