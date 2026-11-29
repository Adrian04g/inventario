# apps/inventory/views.py
from django.db.models import F
from django_filters import rest_framework as filters
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.common.mixins import BusinessScopedMixin
from apps.common.permissions import IsOwnerOrReadOnly
from .models import Category, Product, Supplier
from .serializers import CategorySerializer, ProductSerializer, SupplierSerializer


class CategoryViewSet(BusinessScopedMixin, viewsets.ModelViewSet):
    queryset = Category.objects.all()
    serializer_class = CategorySerializer
    permission_classes = [IsOwnerOrReadOnly]
    pagination_class = None
    search_fields = ['nombre']


class SupplierViewSet(BusinessScopedMixin, viewsets.ModelViewSet):
    queryset = Supplier.objects.all()
    serializer_class = SupplierSerializer
    permission_classes = [IsOwnerOrReadOnly]
    pagination_class = None
    search_fields = ['nombre']


class ProductFilter(filters.FilterSet):
    estado_stock = filters.ChoiceFilter(
        choices=[('AGOTADO', 'Agotado'), ('BAJO', 'Bajo'), ('OK', 'Ok')],
        method='filtrar_estado',
    )

    class Meta:
        model = Product
        fields = ['category', 'proveedor', 'archivado', 'barcode']

    def filtrar_estado(self, qs, name, value):
        if value == 'AGOTADO':
            return qs.filter(stock_actual__lte=0)
        if value == 'BAJO':
            return qs.filter(stock_actual__gt=0, stock_actual__lte=F('stock_minimo'))
        return qs.filter(stock_actual__gt=F('stock_minimo'))


class ProductViewSet(BusinessScopedMixin, viewsets.ModelViewSet):
    queryset = Product.objects.select_related('category', 'proveedor')
    serializer_class = ProductSerializer
    permission_classes = [IsOwnerOrReadOnly]
    filterset_class = ProductFilter
    search_fields = ['nombre', 'barcode']
    ordering_fields = ['nombre', 'stock_actual', 'precio_venta', 'creado']
    ordering = ['nombre']
    http_method_names = ['get', 'post', 'patch', 'head', 'options']   # no hay DELETE (RF-14)

    def get_queryset(self):
        qs = super().get_queryset()
        # por defecto no se listan los archivados (RN-03), salvo que se pida ?archivado=
        if self.action == 'list' and 'archivado' not in self.request.query_params:
            qs = qs.filter(archivado=False)
        return qs

    def _archivar(self, valor):
        producto = self.get_object()
        producto.archivado = valor
        producto.save(update_fields=['archivado'])
        return Response(self.get_serializer(producto).data)

    @action(detail=True, methods=['post'])
    def archive(self, request, pk=None):
        return self._archivar(True)

    @action(detail=True, methods=['post'])
    def unarchive(self, request, pk=None):
        return self._archivar(False)