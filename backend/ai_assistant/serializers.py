from rest_framework import serializers
from .models import AIConversation, AIMessage, AISourceReference

class AISourceReferenceSerializer(serializers.ModelSerializer):
    class Meta:
        model = AISourceReference
        fields = ['id', 'source_type', 'source_id', 'reference_label', 'snippet']


class AIMessageSerializer(serializers.ModelSerializer):
    source_references = AISourceReferenceSerializer(many=True, read_only=True)

    class Meta:
        model = AIMessage
        fields = ['id', 'sender', 'content', 'tokens_used', 'created_at', 'source_references']


class AIConversationSerializer(serializers.ModelSerializer):
    messages = AIMessageSerializer(many=True, read_only=True)

    class Meta:
        model = AIConversation
        fields = ['id', 'organisation', 'title', 'created_at', 'updated_at', 'messages']
        read_only_fields = ['id', 'user', 'organisation', 'created_at', 'updated_at']


class AIQuerySerializer(serializers.Serializer):
    conversation_id = serializers.UUIDField(required=False, allow_null=True)
    question = serializers.CharField(required=True, allow_blank=False)