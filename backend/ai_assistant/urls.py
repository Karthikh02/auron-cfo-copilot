from django.urls import path
from .views import AIQueryAPIView, AIConversationListView

urlpatterns = [
    path('ask/', AIQueryAPIView.as_view(), name='ai-ask'),
    path('conversations/', AIConversationListView.as_view(), name='ai-conversations-list'),
]