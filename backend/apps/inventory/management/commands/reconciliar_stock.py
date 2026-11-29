from django.core.management.base import BaseCommand
from django.db.models import F, IntegerField, Sum, Value
from django.db.models.functions import Coalesce

from apps.inventory.models import Product


class Command(BaseCommand):
    help = 'Compara el stock actual de productos con la suma de sus movimientos.'

    def add_arguments(self, parser):
        parser.add_argument(
            '--corregir',
            action='store_true',
            help='Actualiza stock_actual con la suma de los movimientos.',
        )

    def handle(self, *args, **options):
        diferencias = list(
            Product.objects.annotate(
                stock_movimientos=Coalesce(
                    Sum('movements__cantidad'),
                    Value(0, output_field=IntegerField()),
                ),
            )
            .exclude(stock_actual=F('stock_movimientos'))
            .order_by('nombre', 'pk')
        )

        if not diferencias:
            self.stdout.write(self.style.SUCCESS('No se encontraron diferencias de stock.'))
            return

        for producto in diferencias:
            self.stdout.write(self.style.WARNING(
                f'{producto.nombre} ({producto.pk}): '
                f'stock_actual={producto.stock_actual}, '
                f'suma_movimientos={producto.stock_movimientos}'
            ))
            if options['corregir']:
                Product.objects.filter(pk=producto.pk).update(
                    stock_actual=producto.stock_movimientos,
                )

        if options['corregir']:
            self.stdout.write(self.style.SUCCESS(
                f'Se corrigieron {len(diferencias)} productos.'
            ))
        else:
            self.stdout.write(self.style.WARNING(
                f'Se encontraron {len(diferencias)} productos con diferencias.'
            ))
