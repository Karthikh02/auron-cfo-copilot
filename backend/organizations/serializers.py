from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from django.http import HttpResponse
from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.db import transaction
from rest_framework import serializers

from organizations.models import (
    Organization,
    Branch,
    TransactionCategory,
    FinancialAccount,
    OpeningBalance,
    Department,
    OrganizationFinancialSettings,
    DemoRequest,
)

from accounts.models import Role, OrganisationMembership

User = get_user_model()


# Organization Registration Serializer
class OrganizationRegistrationSerializer(serializers.ModelSerializer):

    owner_full_name = serializers.CharField(write_only=True)
    owner_email = serializers.EmailField(write_only=True)
    password = serializers.CharField(
        write_only=True,
        validators=[validate_password]
    )

    class Meta:
        model = Organization
        fields = [
            "id",
            "name",
            "business_type",
            "industry",
            "country",
            "base_currency",
            "financial_year_start",
            "timezone",
            "employee_count",
            "finance_contact",
            "owner_full_name",
            "owner_email",
            "password",
        ]
        read_only_fields = ["id"]

    def validate_owner_email(self, value):
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError(
                "An account with this email already exists."
            )

        if User.objects.filter(username=value).exists():
            raise serializers.ValidationError(
                "This username is already taken."
            )

        return value

    @transaction.atomic
    def create(self, validated_data):

        full_name = validated_data.pop("owner_full_name")
        email = validated_data.pop("owner_email")
        password = validated_data.pop("password")

        name_parts = full_name.strip().split(maxsplit=1)

        first_name = name_parts[0]
        last_name = name_parts[1] if len(name_parts) > 1 else ""

        owner = User.objects.create_user(
            username=email,
            email=email,
            password=password,
            first_name=first_name,
            last_name=last_name,
        )

        organization = Organization.objects.create(
            primary_administrator=owner,
            approval_status="pending",
            **validated_data
        )

        # Get the Business Owner role from the database.
        business_owner_role = Role.objects.get(
            code="business-owner",
            organization__isnull=True,
            is_system_role=True
        )

        OrganisationMembership.objects.create(
            user=owner,
            organization=organization,
            role=business_owner_role,
            status="active",
        )

        return organization


# Serializer for displaying pending organization details.
class PendingOrganizationSerializer(serializers.ModelSerializer):

    class Meta:
        model = Organization

        fields = [
            "id",
            "name",
            "business_type",
            "industry",
            "country",
            "base_currency",
            "approval_status",
            "created_at",
        ]

        read_only_fields = fields


# Serializer for Super Admin organization approval decisions.
class OrganizationApprovalSerializer(serializers.Serializer):

    action = serializers.ChoiceField(
        choices=["approve", "reject"]
    )

    rejection_reason = serializers.CharField(
        required=False,
        allow_blank=True
    )

    def validate(self, attrs):

        if attrs["action"] == "reject":

            if not attrs.get("rejection_reason", "").strip():
                raise serializers.ValidationError({
                    "rejection_reason": "Please provide a reason for rejection."
                })

        return attrs


# Transaction Category Serializer
class TransactionCategorySerializer(serializers.ModelSerializer):

    class Meta:
        model = TransactionCategory

        fields = [
            "id",
            "organization",
            "name",
            "category_type",
            "description",
            "is_active",
            "created_at",
            "updated_at",
        ]

        read_only_fields = [
            "id",
            "created_at",
            "updated_at",
        ]

    def validate(self, attrs):

        organization = attrs.get(
            "organization",
            self.instance.organization if self.instance else None
        )

        name = attrs.get(
            "name",
            self.instance.name if self.instance else None
        )

        category_type = attrs.get(
            "category_type",
            self.instance.category_type if self.instance else None
        )

        # Prevent duplicate categories in the same organization.
        if organization and name and category_type:

            existing = TransactionCategory.objects.filter(
                organization=organization,
                name__iexact=name,
                category_type=category_type
            )

            if self.instance:
                existing = existing.exclude(id=self.instance.id)

            if existing.exists():
                raise serializers.ValidationError(
                    "This category already exists in this organization."
                )

        return attrs


# Financial Account Serializer
# Used for creating, viewing and updating bank/cash accounts.
class FinancialAccountSerializer(serializers.ModelSerializer):

    class Meta:
        model = FinancialAccount

        fields = [
            "id",
            "organization",
            "branch",
            "account_name",
            "account_type",
            "bank_name",
            "account_number_last4",
            "currency",
            "is_active",
            "created_at",
            "updated_at",
        ]

        read_only_fields = [
            "id",
            "created_at",
            "updated_at",
        ]

    def validate(self, attrs):

        organization = attrs.get(
            "organization",
            self.instance.organization if self.instance else None
        )

        branch = attrs.get(
            "branch",
            self.instance.branch if self.instance else None
        )

        # Ensure the selected branch belongs to the organization.
        if branch and organization:
            if branch.organization_id != organization.id:
                raise serializers.ValidationError({
                    "branch": (
                        "This branch does not belong to "
                        "the selected organization."
                    )
                })

        return attrs



# Opening Balance Serializer
# Used for creating, viewing and updating opening balances.

class OpeningBalanceSerializer(serializers.ModelSerializer):

    class Meta:
        model = OpeningBalance

        fields = [
            "id",
            "financial_account",
            "opening_amount",
            "opening_date",
            "currency",
            "created_at",
            "updated_at",
        ]

        read_only_fields = [
            "id",
            "created_at",
            "updated_at",
        ]

    def validate(self, attrs):

        financial_account = attrs.get(
            "financial_account",
            self.instance.financial_account if self.instance else None
        )

        currency = attrs.get(
            "currency",
            self.instance.currency if self.instance else None
        )

        # Ensure the opening balance uses the account's currency.
        if financial_account and currency:
            if financial_account.currency.upper() != currency.upper():
                raise serializers.ValidationError({
                    "currency": (
                        "Opening balance currency must match "
                        "the financial account currency."
                    )
                })

        return attrs


class DepartmentSerializer(serializers.ModelSerializer):

    class Meta:
        model = Department
        fields = '__all__'


        # Organization Financial Settings Serializer
# Used for creating, viewing and updating financial settings.

class OrganizationFinancialSettingsSerializer(serializers.ModelSerializer):

    class Meta:
        model = OrganizationFinancialSettings

        fields = [
            "id",
            "organization",
            "payroll_frequency",
            "customer_payment_terms",
            "supplier_payment_terms",
            "budget_period",
            "report_frequency",
            "report_format",
            "created_at",
            "updated_at",
        ]

        read_only_fields = [
            "id",
            "organization",
            "created_at",
            "updated_at",
        ]


class BranchSerializer(serializers.ModelSerializer):

    class Meta:
        model = Branch

        fields = [
            "id",
            "organization",
            "department",
            "branch_name",
            "address",
            "city",
            "state",
            "country",
            "is_active",
            "created_at",
            "updated_at",
        ]

        read_only_fields = [
            "id",
            "created_at",
            "updated_at",
        ]

    def validate(self, attrs):

        organization = attrs.get(
            "organization",
            self.instance.organization if self.instance else None
        )

        department = attrs.get(
            "department",
            self.instance.department if self.instance else None
        )

        if department and organization:
            if department.organization_id != organization.id:
                raise serializers.ValidationError({
                    "department": (
                        "This department does not belong "
                        "to the selected organization."
                    )
                })

        return attrs



# --------------------------------------------------
# 16. Organization Logo Upload API
# --------------------------------------------------

class OrganizationLogoUploadSerializer(serializers.Serializer):

    logo = serializers.ImageField()

    def validate_logo(self, value):

        # Allow PNG and JPG/JPEG files only.
        allowed_extensions = [".png", ".jpg", ".jpeg"]

        import os
        extension = os.path.splitext(value.name)[1].lower()

        if extension not in allowed_extensions:
            raise serializers.ValidationError(
                "Only PNG and JPG images are allowed."
            )

        # Maximum file size: 5 MB.
        if value.size > 5 * 1024 * 1024:
            raise serializers.ValidationError(
                "Image size must not exceed 5 MB."
            )

        return value




# Organization Owner Update Serializer
# Allows the owner to update their organization's basic details.

class OrganizationUpdateSerializer(serializers.ModelSerializer):

    class Meta:
        model = Organization

        fields = [
            "name",
            "business_type",
            "industry",
            "country",
            "base_currency",
            "financial_year_start",
            "timezone",
            "employee_count",
            "finance_contact",
        ]


class DemoRequestSerializer(serializers.ModelSerializer):
    owner_email = serializers.EmailField(source="business_email", required=False)
    business_email = serializers.EmailField(required=False)
    phone_number = serializers.CharField(
        max_length=32, required=False, allow_blank=True, default=""
    )

    def validate(self, attrs):
        if not attrs.get("business_email"):
            raise serializers.ValidationError(
                {"owner_email": ["Owner email is required."]}
            )
        return attrs

    class Meta:
        model = DemoRequest
        fields = [
            "id",
            "business_email",
            "owner_email",
            "full_name",
            "company_name",
            "phone_number",
            "business_type",
            "team_size",
            "primary_focus",
            "notes",
            "status",
            "rejection_reason",
            "reviewed_at",
            "created_at",
        ]
        read_only_fields = [
            "id",
            "status",
            "rejection_reason",
            "reviewed_at",
            "created_at",
        ]


class DemoWorkspaceSettingsSerializer(serializers.Serializer):
    business_type = serializers.CharField(max_length=100)
    industry = serializers.CharField(max_length=100)
    country = serializers.CharField(max_length=100)
    base_currency = serializers.CharField(max_length=10)
    financial_year_start = serializers.DateField()
    timezone = serializers.CharField(max_length=100)
    employee_count = serializers.IntegerField(min_value=0, required=False, default=0)

    def validate_timezone(self, value):
        try:
            ZoneInfo(value)
        except ZoneInfoNotFoundError as exc:
            raise serializers.ValidationError("Enter a valid IANA timezone.") from exc
        return value


class DemoRequestApprovalSerializer(serializers.Serializer):
    action = serializers.ChoiceField(
        choices=["approve", "provision", "reject", "resend_setup"],
    )
    organization = DemoWorkspaceSettingsSerializer(required=False)
    rejection_reason = serializers.CharField(required=False, allow_blank=True)

    def validate(self, attrs):
        action = attrs["action"]
        if action in ("approve", "provision") and "organization" not in attrs:
            raise serializers.ValidationError({
                "organization": "Organization settings are required to provision demo access."
            })
        if action == "reject" and not attrs.get("rejection_reason", "").strip():
            raise serializers.ValidationError({
                "rejection_reason": "Please provide a reason for rejection."
            })
        return attrs
