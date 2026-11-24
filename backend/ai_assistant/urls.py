from django.urls import path
from .views import AIQueryAPIView, AIConversationListView
from .razorpay_views import quota_status, create_order, verify_payment

urlpatterns = [
    path('ask/', AIQueryAPIView.as_view(), name='ai-ask'),
    path('conversations/', AIConversationListView.as_view(), name='ai-conversations-list'),
    path('quota/', quota_status, name='ai-quota-status'),
    path('billing/create-order/', create_order, name='ai-billing-create-order'),
    path('billing/verify-payment/', verify_payment, name='ai-billing-verify-payment'),
]
