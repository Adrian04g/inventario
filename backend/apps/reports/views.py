from decimal import Decimal

from django.db.models import Count, DecimalField, ExpressionWrapper, F, Sum
from django.db.models.functions import TruncMonth
from django.utils import timezone
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.common.permissions import IsOwner
from apps.inventory.models import Product
from apps.movements.models import InventoryMovement, Purchase
from apps.movements.serializers import MovementSerializer


def shift_month(value, offset):
    month_index = value.year * 12 + value.month - 1 + offset
    year, month = divmod(month_index, 12)
    return value.replace(year=year, month=month + 1, day=1)


class DashboardSummaryView(APIView):
    permission_classes = [IsAuthenticated, IsOwner]

    def get(self, request):
        business = request.user.business
        now = timezone.localtime()
        month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
        next_month = shift_month(month_start, 1)
        trend_start = shift_month(month_start, -5)

        products = Product.objects.filter(business=business, archivado=False)
        inventory_value = products.filter(stock_actual__gt=0).aggregate(
            total=Sum(ExpressionWrapper(
                F('stock_actual') * F('costo_promedio'),
                output_field=DecimalField(max_digits=24, decimal_places=2),
            ))
        )['total'] or Decimal('0.00')

        low_stock = products.filter(stock_actual__lte=F('stock_minimo'))
        low_stock_products = low_stock.order_by('stock_actual', 'nombre')[:8]

        active_purchases = Purchase.objects.filter(
            business=business,
            estado=Purchase.Estado.ACTIVA,
        )
        current_purchases = active_purchases.filter(
            fecha__gte=month_start,
            fecha__lt=next_month,
        )
        purchase_totals = current_purchases.aggregate(
            total=Sum('total'),
            count=Count('id'),
        )
        trend_rows = (
            active_purchases.filter(fecha__gte=trend_start, fecha__lt=next_month)
            .annotate(month=TruncMonth('fecha'))
            .values('month')
            .annotate(total=Sum('total'))
            .order_by('month')
        )
        totals_by_month = {}
        for row in trend_rows:
            month = row['month']
            if timezone.is_aware(month):
                month = timezone.localtime(month)
            totals_by_month[(month.year, month.month)] = row['total'] or Decimal('0.00')

        purchase_trend = []
        for offset in range(-5, 1):
            month = shift_month(month_start, offset)
            purchase_trend.append({
                'month': month.strftime('%Y-%m'),
                'total': str(totals_by_month.get((month.year, month.month), Decimal('0.00'))),
            })

        recent_movements = (
            InventoryMovement.objects
            .filter(business=business)
            .select_related('product', 'creado_por')
            .order_by('-fecha', '-recibido')[:8]
        )

        return Response({
            'inventory_value': str(inventory_value),
            'low_stock_count': low_stock.count(),
            'monthly_purchases_total': str(purchase_totals['total'] or Decimal('0.00')),
            'monthly_purchases_count': purchase_totals['count'],
            'purchase_trend': purchase_trend,
            'low_stock_products': [
                {
                    'id': str(product.id),
                    'nombre': product.nombre,
                    'stock_actual': product.stock_actual,
                    'stock_minimo': product.stock_minimo,
                    'unidad': product.unidad,
                }
                for product in low_stock_products
            ],
            'recent_movements': MovementSerializer(
                recent_movements,
                many=True,
                context={'request': request},
            ).data,
        })
