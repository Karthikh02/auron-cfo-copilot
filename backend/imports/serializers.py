
import os

from rest_framework import serializers

from imports.models import FinancialImport


class FinancialImportSerializer(serializers.ModelSerializer):

    class Meta:
        model = FinancialImport
        fields = [
            "id",
            "organization",
            "file",
            "file_type",
            "status",
            "total_rows",
            "successful_rows",
            "failed_rows",
            "error_message",
            "created_at",
        ]

        read_only_fields = [
            "id",
            "status",
            "total_rows",
            "successful_rows",
            "failed_rows",
            "error_message",
            "created_at",
        ]

    def validate_file(self, value):

        extension = os.path.splitext(value.name)[1].lower()

        allowed_extensions = [".csv", ".xlsx"]

        if extension not in allowed_extensions:
            raise serializers.ValidationError(
                "Only CSV and XLSX files are allowed."
            )

        # Limit upload size to 10 MB.
        if value.size > 10 * 1024 * 1024:
            raise serializers.ValidationError(
                "File size must not exceed 10 MB."
            )

        return value

    def validate(self, attrs):

        extension = os.path.splitext(
            attrs["file"].name
        )[1].lower()

        expected_type = {
            ".csv": "csv",
            ".xlsx": "xlsx",
        }[extension]

        if attrs.get("file_type") != expected_type:
            raise serializers.ValidationError({
                "file_type": "File type does not match the uploaded file."
            })

        return attrs

