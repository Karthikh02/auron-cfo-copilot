
import csv
from datetime import date, datetime
from decimal import Decimal, InvalidOperation
from io import TextIOWrapper

from django.db import transaction
from django.utils.dateparse import parse_date

from openpyxl import load_workbook

from imports.models import FinancialImport
from transactions.models import Transaction
from organizations.models import (
    FinancialAccount,
    Branch,
    TransactionCategory,
)


REQUIRED_COLUMNS = [
    "transaction_date",
    "description",
    "amount",
    "transaction_type",
    "currency",
    "financial_account_id",
]


def read_csv_file(file):
    text_file = TextIOWrapper(file, encoding="utf-8-sig")
    reader = csv.DictReader(text_file)

    if not reader.fieldnames:
        raise ValueError("CSV file is empty.")

    headers = [h.strip().lower() for h in reader.fieldnames]
    reader.fieldnames = headers

    return headers, list(reader)


def read_excel_file(file):
    workbook = load_workbook(file, read_only=True, data_only=True)
    worksheet = workbook.active

    rows = worksheet.iter_rows(values_only=True)

    try:
        header_row = next(rows)
    except StopIteration:
        raise ValueError("Excel file is empty.")

    headers = [
        str(value).strip().lower() if value is not None else ""
        for value in header_row
    ]

    records = []

    for row in rows:
        records.append(dict(zip(headers, row)))

    workbook.close()

    return headers, records


def parse_transaction_date(value):

    if isinstance(value, datetime):
        return value.date()

    if isinstance(value, date):
        return value

    if value is None:
        raise ValueError("Transaction date is required.")

    date_value = parse_date(str(value).strip())

    if date_value:
        return date_value

    for date_format in ("%d-%m-%Y", "%d/%m/%Y"):
        try:
            return datetime.strptime(
                str(value).strip(),
                date_format
            ).date()
        except ValueError:
            continue

    raise ValueError("Invalid transaction date.")


def process_financial_import(import_record):

    import_record.status = "processing"
    import_record.error_message = ""
    import_record.total_rows = 0
    import_record.successful_rows = 0
    import_record.failed_rows = 0
    import_record.save()

    errors = []

    try:
        with import_record.file.open("rb") as uploaded_file:

            if import_record.file_type == "csv":
                headers, records = read_csv_file(uploaded_file)

            elif import_record.file_type == "xlsx":
                headers, records = read_excel_file(uploaded_file)

            else:
                raise ValueError("Unsupported file type.")

        missing_columns = [
            column for column in REQUIRED_COLUMNS
            if column not in headers
        ]

        if missing_columns:
            raise ValueError(
                "Missing required columns: "
                + ", ".join(missing_columns)
            )

        import_record.total_rows = len(records)

        for row_number, row in enumerate(records, start=2):

            try:
                with transaction.atomic():

                    organization = import_record.organization

                    transaction_date = parse_transaction_date(
                        row.get("transaction_date")
                    )

                    description = str(
                        row.get("description") or ""
                    ).strip()

                    if not description:
                        raise ValueError("Description is required.")

                    amount = Decimal(
                        str(row.get("amount")).strip()
                    )

                    if not amount.is_finite() or amount <= 0:
                        raise ValueError(
                            "Amount must be a positive number."
                        )

                    transaction_type = str(
                        row.get("transaction_type") or ""
                    ).strip().lower()

                    if transaction_type not in ["revenue", "expense"]:
                        raise ValueError(
                            "Transaction type must be revenue or expense."
                        )

                    currency = str(
                        row.get("currency") or ""
                    ).strip().upper()

                    if not currency:
                        raise ValueError("Currency is required.")

                    account_id = int(row.get("financial_account_id"))

                    account = FinancialAccount.objects.get(
                        id=account_id,
                        organization=organization,
                        is_active=True
                    )

                    if account.currency.upper() != currency:
                        raise ValueError(
                            "Currency does not match financial account."
                        )

                    branch = None
                    branch_id = row.get("branch_id")

                    if branch_id not in [None, ""]:
                        branch = Branch.objects.get(
                            id=int(branch_id),
                            organization=organization,
                            is_active=True
                        )

                    category = None
                    category_id = row.get("category_id")

                    if category_id not in [None, ""]:
                        category = TransactionCategory.objects.get(
                            id=int(category_id),
                            organization=organization,
                            is_active=True
                        )

                        if category.category_type != transaction_type:
                            raise ValueError(
                                "Category type does not match transaction type."
                            )

                    Transaction.objects.create(
                        organization=organization,
                        branch=branch,
                        financial_account=account,
                        category=category,
                        transaction_type=transaction_type,
                        transaction_date=transaction_date,
                        description=description,
                        amount=amount,
                        currency=currency,
                        reference_number=str(
                            row.get("reference_number") or ""
                        ).strip(),
                        source="import",
                    )

                import_record.successful_rows += 1

            except Exception as exc:
                import_record.failed_rows += 1

                if len(errors) < 20:
                    errors.append(
                        f"Row {row_number}: {str(exc)}"
                    )

        import_record.status = (
            "completed"
            if import_record.successful_rows > 0
            else "failed"
        )

        import_record.error_message = "\n".join(errors)

        if import_record.failed_rows > 0 and not errors:
            import_record.error_message = (
                "Some rows could not be imported."
            )

    except Exception as exc:

        import_record.status = "failed"
        import_record.error_message = str(exc)

    import_record.save()

    return import_record
