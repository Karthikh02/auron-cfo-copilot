
from rest_framework import views, status, permissions
from rest_framework.response import Response
from django.shortcuts import get_object_or_404

from accounts.models import OrganisationMembership
from organizations.models import Organization

from .models import AIConversation
from .serializers import AIQuerySerializer, AIConversationSerializer
from .services import AICFOAssistantService


class AIQueryAPIView(views.APIView):

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):

        serializer = AIQuerySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        # Get organisation ID from request header.
        org_id = request.headers.get("X-Organisation-ID")

        if not org_id:
            return Response(
                {"error": "Organisation context missing."},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Get only an approved organisation.
        organisation = get_object_or_404(
            Organization,
            id=org_id,
            approval_status="approved"
        )

        # Verify active organisation membership.
        membership_exists = OrganisationMembership.objects.filter(
            user=request.user,
            organization=organisation,
            status="active"
        ).exists()

        if not membership_exists:
            return Response(
                {"error": "You do not have access to this organisation."},
                status=status.HTTP_403_FORBIDDEN
            )

        # Retrieve the requested conversation, if supplied.
        conversation_id = serializer.validated_data.get(
            "conversation_id"
        )

        conversation = None

        if conversation_id:
            conversation = get_object_or_404(
                AIConversation,
                id=conversation_id,
                organisation=organisation,
                user=request.user
            )

        question = serializer.validated_data["question"]

        try:

            updated_conversation = AICFOAssistantService.process_query(
                organisation=organisation,
                user=request.user,
                question=question,
                conversation=conversation
            )

            response_serializer = AIConversationSerializer(
                updated_conversation
            )

            return Response(
                response_serializer.data,
                status=status.HTTP_200_OK
            )

        except Exception:
            return Response(
                {"error": "Unable to process your AI request."},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )


class AIConversationListView(views.APIView):

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):

        # Get organisation ID from request header.
        org_id = request.headers.get("X-Organisation-ID")

        if not org_id:
            return Response(
                {"error": "Organisation context missing."},
                status=status.HTTP_400_BAD_REQUEST
            )

        organisation = get_object_or_404(
            Organization,
            id=org_id,
            approval_status="approved"
        )

        # Verify active organisation membership.
        membership_exists = OrganisationMembership.objects.filter(
            user=request.user,
            organization=organisation,
            status="active"
        ).exists()

        if not membership_exists:
            return Response(
                {"error": "You do not have access to this organisation."},
                status=status.HTTP_403_FORBIDDEN
            )

        # Return only this user's conversations.
        conversations = AIConversation.objects.filter(
            organisation=organisation,
            user=request.user
        ).order_by("-updated_at")

        serializer = AIConversationSerializer(
            conversations,
            many=True
        )

        return Response(
            serializer.data,
            status=status.HTTP_200_OK
        )
