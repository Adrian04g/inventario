from django.contrib import admin
from .models import Business, User


@admin.register(Business)
class BusinessAdmin(admin.ModelAdmin):
    list_display = ('nombre', 'moneda', 'stock_minimo_defecto', 'creado')
    search_fields = ('nombre',)
    readonly_fields = ('creado',)


admin.site.register(User)
