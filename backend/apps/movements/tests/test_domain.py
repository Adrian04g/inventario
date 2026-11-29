# apps/movements/tests/test_domain.py   (agrega __init__.py en tests/)
from decimal import Decimal
import pytest
from apps.movements.domain import costo_promedio_ponderado as cpp


@pytest.mark.parametrize('stock,costo,qty,entrante,esperado', [
    (10, '100', 10, '200', '150.00'),
    (0, '100', 5, '300', '300.00'),     # sin stock: manda el costo nuevo
    (-5, '100', 10, '200', '200.00'),   # stock negativo no arrastra costo
    (1, '10', 2, '11', '10.67'),        # redondeo a centavos
])
def test_costo_promedio(stock, costo, qty, entrante, esperado):
    assert cpp(stock, Decimal(costo), qty, Decimal(entrante)) == Decimal(esperado)