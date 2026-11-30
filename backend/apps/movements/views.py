# apps/movements/views.py
from django.utils import timezone
from rest_framework import mixins, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.common.mixins import BusinessScopedMixin
from apps.common.permissions import IsOwner
from .models import InventoryMovement, Purchase
from .serializers import (AdjustSerializer, BatchMovementSerializer, MovementSerializer,
                          PurchaseCreateSerializer, PurchaseSerializer, UndoSerializer)
from .services import (DomainError, ajustar_stock, anular_compra, crear_compra, procesar_lote, deshacer_movimientos)


class MovementViewSet(BusinessScopedMixin, mixins.ListModelMixin, mixins.RetrieveModelMixin,
                      viewsets.GenericViewSet):
    queryset = InventoryMovement.objects.select_related('product', 'creado_por')
    serializer_class = MovementSerializer
    filterset_fields = {'product': ['exact'], 'tipo': ['exact'], 'purchase': ['exact'],
                        'fecha': ['gte', 'lte']}
    ordering_fields = ['fecha', 'recibido']

    @action(detail=False, methods=['post'], url_path='batch')
    def batch(self, request):
        """Compras/salidas rápidas desde el móvil. Siempre 200; el detalle va por ítem."""
        entrada = BatchMovementSerializer(data=request.data)
        entrada.is_valid(raise_exception=True)
        aceptados, rechazados, advertencias = procesar_lote(
            business=request.user.business, usuario=request.user,
            items=entrada.validated_data['movements'],
        )
        return Response({'accepted': aceptados, 'rejected': rechazados, 'warnings': advertencias})

    @action(detail=False, methods=['post'], permission_classes=[IsAuthenticated, IsOwner])
    def adjust(self, request):
        """Inventario inicial y ajustes con motivo obligatorio (RF-13). Solo el propietario."""
        entrada = AdjustSerializer(data=request.data, context=self.get_serializer_context())
        entrada.is_valid(raise_exception=True)
        try:
            movimiento, _ = ajustar_stock(
                business=request.user.business, usuario=request.user,
                product_id=entrada.validated_data['product'].pk,
                cantidad=entrada.validated_data['cantidad'],
                motivo=entrada.validated_data['motivo'],
            )
        except DomainError as e:
            return Response({'code': e.code, 'detail': e.detail}, status=409)
        return Response(self.get_serializer(movimiento).data, status=201)

    @action(detail=False, methods=['post'])
    def undo(self, request):
        entrada = UndoSerializer(data=request.data)
        entrada.is_valid(raise_exception=True)
        revertidos, rechazados = deshacer_movimientos(
            business=request.user.business, usuario=request.user, ids=entrada.validated_data['ids'])
        return Response({'undone': revertidos, 'rejected': rechazados})


class PurchaseViewSet(BusinessScopedMixin, mixins.ListModelMixin, mixins.RetrieveModelMixin,
                      mixins.CreateModelMixin, viewsets.GenericViewSet):
    queryset = Purchase.objects.select_related('supplier', 'creado_por').prefetch_related('items__product')
    serializer_class = PurchaseSerializer
    permission_classes = [IsAuthenticated, IsOwner]
    filterset_fields = {'estado': ['exact'], 'supplier': ['exact'], 'fecha': ['gte', 'lte']}
    ordering_fields = ['fecha', 'total']

    def create(self, request, *args, **kwargs):
        entrada = PurchaseCreateSerializer(data=request.data, context=self.get_serializer_context())
        entrada.is_valid(raise_exception=True)
        datos = entrada.validated_data
        business = request.user.business

        if 'id' in datos:   # idempotencia (RN-07)
            dueno = Purchase.objects.filter(pk=datos['id']).values_list('business_id', flat=True).first()
            if dueno == business.id:
                existente = self.get_queryset().get(pk=datos['id'])
                return Response(self.get_serializer(existente).data, status=200)
            if dueno is not None:
                raise ValidationError({'id': 'Identificador no válido.'})

        try:
            compra = crear_compra(
                business=business, usuario=request.user, id=datos.get('id'),
                supplier=datos.get('supplier'), nota=datos['nota'],
                fecha=datos.get('fecha') or timezone.now(), items=datos['items'],
            )
        except DomainError as e:
            raise ValidationError({'items': e.detail})
        compra = self.get_queryset().get(pk=compra.pk)
        return Response(self.get_serializer(compra).data, status=201)

    @action(detail=True, methods=['post'])
    def void(self, request, pk=None):
        compra = self.get_object()   # garantiza que es de tu negocio (404 si no)
        try:
            anular_compra(compra_id=compra.pk, business=request.user.business,
                          usuario=request.user, motivo=request.data.get('motivo', ''))
        except DomainError as e:
            return Response({'code': e.code, 'detail': e.detail}, status=409)
        return Response(self.get_serializer(self.get_object()).data)