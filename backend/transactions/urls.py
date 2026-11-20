from django.urls import path

from transactions.views import (
    TransactionListCreateView,
    TransactionDetailView,
    TransactionMarkReviewedView,
)

urlpatterns = [
    path(
        "",
        TransactionListCreateView.as_view(),
        name="transaction-list-create"
    ),
    path(
        "<int:pk>/",
        TransactionDetailView.as_view(),
        name="transaction-detail"
    ),
    path(
        "<int:pk>/review/",
        TransactionMarkReviewedView.as_view(),
        name="transaction-mark-reviewed"
    ),
]