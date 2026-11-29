# apps/movements/admin.py
from django.contrib import admin
from .models import InventoryMovement, Purchase, PurchaseItem

admin.site.register(Purchase)
admin.site.register(PurchaseItem)


@admin.register(InventoryMovement)
class MovementAdmin(admin.ModelAdmin):
    list_display = ['fecha', 'business', 'product', 'tipo', 'cantidad']
    def has_add_permission(self, request): return False
    def has_change_permission(self, request, obj=None): return False
    def has_delete_permission(self, request, obj=None): return False