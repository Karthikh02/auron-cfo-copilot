
from django.contrib import admin
from .models import (
    AIConversation,
    AIMessage,
    AISourceReference,
    SubscriptionPurchase,
)


class AISourceReferenceInline(admin.TabularInline):
    model = AISourceReference
    extra = 0
    readonly_fields = [
        'source_type',
        'source_id',
        'reference_label',
        'snippet',
        'created_at',
    ]


class AIMessageInline(admin.TabularInline):
    model = AIMessage
    extra = 0
    readonly_fields = [
        'sender',
        'content',
        'tokens_used',
        'created_at',
    ]


@admin.register(AIConversation)
class AIConversationAdmin(admin.ModelAdmin):
    list_display = [
        'title',
        'organisation',
        'user',
        'created_at',
        'updated_at',
    ]
    list_filter = ['created_at', 'organisation']
    search_fields = ['title', 'organisation__name', 'user__email']
    inlines = [AIMessageInline]


@admin.register(AIMessage)
class AIMessageAdmin(admin.ModelAdmin):
    list_display = [
        'conversation',
        'sender',
        'tokens_used',
        'created_at',
    ]
    list_filter = ['sender', 'created_at']
    inlines = [AISourceReferenceInline]


@admin.register(AISourceReference)
class AISourceReferenceAdmin(admin.ModelAdmin):
    list_display = [
        'reference_label',
        'source_type',
        'source_id',
        'message',
        'created_at',
    ]
    list_filter = ['source_type', 'created_at']
    search_fields = ['reference_label', 'source_id', 'snippet']


@admin.register(SubscriptionPurchase)
class SubscriptionPurchaseAdmin(admin.ModelAdmin):
    list_display = [
        'customer_email',
        'plan',
        'amount',
        'payment_status',
        'razorpay_order_id',
        'registration_completed',
        'created_at',
    ]

    list_filter = [
        'plan',
        'payment_status',
        'registration_completed',
        'created_at',
    ]

    search_fields = [
        'customer_email',
        'razorpay_order_id',
        'razorpay_payment_id',
    ]

    readonly_fields = [
        'id',
        'razorpay_order_id',
        'razorpay_payment_id',
        'registration_token',
        'created_at',
        'updated_at',
    ]

    ordering = ['-created_at']
