# apps/movements/domain.py
from decimal import Decimal, ROUND_HALF_UP

CENTAVOS = Decimal('0.01')


def costo_promedio_ponderado(stock_actual, costo_actual, cantidad_entrante, costo_entrante):
    """RN-05. Si el stock está en cero o negativo, el costo nuevo es el de lo que entra."""
    base = max(stock_actual, 0)
    total = base + cantidad_entrante
    if total <= 0:
        return Decimal(costo_entrante).quantize(CENTAVOS, rounding=ROUND_HALF_UP)
    valor = Decimal(base) * Decimal(costo_actual) + Decimal(cantidad_entrante) * Decimal(costo_entrante)
    return (valor / Decimal(total)).quantize(CENTAVOS, rounding=ROUND_HALF_UP)