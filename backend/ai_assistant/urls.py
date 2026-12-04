
from django.urls import path
from .views import AIQueryAPIView, AIConversationListView
from .razorpay_views import (
    quota_status,
    create_order,
    verify_payment,
    create_public_order,
    verify_public_payment,
    ResendPublicRegistrationEmailView,
)

urlpatterns = [
    path('ask/', AIQueryAPIView.as_view(), name='ai-ask'),
    path('conversations/', AIConversationListView.as_view(), name='ai-conversations-list'),

    path('quota/', quota_status, name='ai-quota-status'),

    # Existing authenticated billing endpoints
    path('billing/create-order/', create_order, name='ai-billing-create-order'),
    path('billing/verify-payment/', verify_payment, name='ai-billing-verify-payment'),

    # New public paid-first checkout endpoints
    path('billing/public/create-order/', create_public_order, name='ai-public-create-order'),
    path('billing/public/verify-payment/', verify_public_payment, name='ai-public-verify-payment'),
    path(
        'billing/purchases/<uuid:purchase_id>/resend-registration/',
        ResendPublicRegistrationEmailView.as_view(),
        name='ai-resend-registration-email',
    ),
]
