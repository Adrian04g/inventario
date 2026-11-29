# apps/movements/urls.py
from rest_framework.routers import DefaultRouter
from .views import MovementViewSet, PurchaseViewSet

router = DefaultRouter()
router.register('purchases', PurchaseViewSet, basename='purchases')
router.register('movements', MovementViewSet, basename='movements')
urlpatterns = router.urls