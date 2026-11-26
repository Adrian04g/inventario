import uuid
from django.contrib.auth.models import AbstractUser
from django.db import models


class Business(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    nombre = models.CharField(max_length=120)
    moneda = models.CharField(max_length=3, default='COP')
    stock_minimo_defecto = models.PositiveIntegerField(default=5)
    creado = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.nombre


class User(AbstractUser):
    class Rol(models.TextChoices):
        OWNER = 'OWNER', 'Propietario'
        OPERATOR = 'OPERATOR', 'Operador'

    business = models.ForeignKey(
        Business, on_delete=models.CASCADE, related_name='users', null=True, blank=True
    )
    rol = models.CharField(max_length=10, choices=Rol.choices, default=Rol.OPERATOR)