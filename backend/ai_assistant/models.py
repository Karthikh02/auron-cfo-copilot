
import uuid
from django.db import models
from django.conf import settings


class AIConversation(models.Model):
    """
    Tracks chat sessions for the AI CFO Assistant per organization and user.
    """

    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False
    )

    organisation = models.ForeignKey(
        'organizations.Organization',
        on_delete=models.CASCADE,
        related_name='ai_conversations',
        db_index=True
    )

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='ai_conversations'
    )

    title = models.CharField(
        max_length=255,
        default="New Conversation"
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        indexes = [
            models.Index(fields=['organisation', '-updated_at']),
        ]
        verbose_name = "AI Conversation"
        verbose_name_plural = "AI Conversations"

    def __str__(self):
        return f"{self.title} ({self.organisation.name})"


class AIMessage(models.Model):
    """
    Stores individual dialogue exchanges within an AI conversation.
    """

    SENDER_CHOICES = [
        ('user', 'User'),
        ('assistant', 'Assistant'),
    ]

    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False
    )

    conversation = models.ForeignKey(
        AIConversation,
        on_delete=models.CASCADE,
        related_name='messages',
        db_index=True
    )

    sender = models.CharField(
        max_length=20,
        choices=SENDER_CHOICES
    )

    content = models.TextField()
    tokens_used = models.IntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.sender} - {self.conversation.title}"


class AISourceReference(models.Model):
    """
    Stores source references used in AI assistant responses.
    """

    SOURCE_TYPE_CHOICES = [
        ('account', 'Account'),
        ('transaction', 'Transaction'),
        ('invoice', 'Invoice'),
        ('expense', 'Expense'),
        ('other', 'Other'),
    ]

    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False
    )

    message = models.ForeignKey(
        AIMessage,
        on_delete=models.CASCADE,
        related_name='source_references'
    )

    source_type = models.CharField(
        max_length=50,
        choices=SOURCE_TYPE_CHOICES
    )

    source_id = models.CharField(max_length=255)
    reference_label = models.CharField(max_length=255)
    snippet = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.reference_label


class AIQuota(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='ai_quotas'
    )
    organisation = models.ForeignKey(
        'organizations.Organization',
        on_delete=models.CASCADE,
        related_name='ai_quotas'
    )
    plan = models.CharField(max_length=20, default='free')
    questions_used = models.PositiveIntegerField(default=0)
    question_limit = models.PositiveIntegerField(default=10)
    subscription_expiry = models.DateTimeField(null=True, blank=True)
    razorpay_payment_id = models.CharField(max_length=120, null=True, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ('user', 'organisation')


class AIQuota(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='ai_quotas'
    )
    organisation = models.ForeignKey(
        'organizations.Organization',
        on_delete=models.CASCADE,
        related_name='ai_quotas'
    )
    plan = models.CharField(max_length=20, default='free')
    questions_used = models.PositiveIntegerField(default=0)
    question_limit = models.PositiveIntegerField(default=10)
    subscription_expiry = models.DateTimeField(null=True, blank=True)
    razorpay_payment_id = models.CharField(max_length=120, null=True, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ('user', 'organisation')
