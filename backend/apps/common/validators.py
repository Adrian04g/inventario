# apps/common/validators.py
from rest_framework import serializers


def validar_unico_en_negocio(serializer, model, campo, valor, mensaje='Ya existe un registro con este valor.'):
    request = serializer.context['request']
    qs = model.objects.filter(business=request.user.business, **{f'{campo}__iexact': valor})
    if serializer.instance:
        qs = qs.exclude(pk=serializer.instance.pk)
    if qs.exists():
        raise serializers.ValidationError(mensaje)
    return valor