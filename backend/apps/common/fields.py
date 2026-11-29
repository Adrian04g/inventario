# apps/common/fields.py
from rest_framework import serializers


class BusinessPrimaryKeyField(serializers.PrimaryKeyRelatedField):
    """Solo acepta ids de objetos del negocio del usuario autenticado."""
    def get_queryset(self):
        request = self.context['request']
        return super().get_queryset().filter(business=request.user.business)