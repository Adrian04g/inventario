# apps/common/mixins.py
from rest_framework.permissions import IsAuthenticated
from .permissions import HasBusiness


class BusinessScopedMixin:
    """Todo ViewSet que lo use solo ve y crea datos de SU negocio (RN-06)."""
    permission_classes = [IsAuthenticated, HasBusiness]

    def get_queryset(self):
        return super().get_queryset().filter(business=self.request.user.business)

    def perform_create(self, serializer):
        serializer.save(business=self.request.user.business)