import csv
from datetime import date, datetime
from decimal import Decimal, InvalidOperation
from io import TextIOWrapper

from django.db import transaction
from django.utils.dateparse import parse_date

from openpyxl import load_workbook

from imports.models import FinancialImport
from transactions.models import Transaction
from transactions.de_bridge import (
    resolve_import_category,
    build_import_quality_report,
)
from organizations.models import (
    FinancialAccount,
    Branch,
    TransactionCategory,
)


# Required columns in CSV and Excel files.
REQUIRED_COLUMNS = [
    "transaction_date",
    "description",
    "amount",
    "transaction_type",
    "currency",
    "financial_account_id",
]


# Read CSV file.
def read_csv_file(file):
    text_file = TextIOWrapper(file, encoding="utf-8-sig")
    reader = csv.DictReader(text_file)

    if not reader.fieldnames:
        raise ValueError("CSV file is empty.")

    headers = [h.strip().lower() for h in reader.fieldnames]
    reader.fieldnames = headers

    return headers, list(reader)


# Read Excel file.
def read_excel_file(file):
    workbook = load_workbook(
        file,
        read_only=True,
        data_only=True
    )

    try:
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

        return headers, records

    finally:
        workbook.close()


# Convert transaction date into Python date format.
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


# Check whether a transaction already exists.
def check_duplicate_transaction(
    organization,
    account,
    transaction_date,
    description,
    amount,
    transaction_type,
    currency,
    reference_number,
):

    existing_transactions = Transaction.objects.filter(
        organization=organization,
        financial_account=account,
        transaction_date=transaction_date,
        amount=amount,
        transaction_type=transaction_type,
        currency=currency,
    )

    # If reference number is available,
    # use it to identify duplicate transactions.
    if reference_number:
        return existing_transactions.filter(
            reference_number=reference_number
        ).exists()

    # If reference number is unavailable,
    # compare transaction description also.
    return existing_transactions.filter(
        description__iexact=description
    ).exists()


# Process uploaded financial import.
def process_financial_import(import_record):

    import_record.status = "processing"
    import_record.error_message = ""
    import_record.total_rows = 0
    import_record.successful_rows = 0
    import_record.failed_rows = 0
    import_record.save()

    errors = []
    valid_de_records = []
    invalid_de_records = []
    exact_duplicates = []

    try:

        # Read uploaded file.
        with import_record.file.open("rb") as uploaded_file:

            if import_record.file_type == "csv":
                headers, records = read_csv_file(uploaded_file)

            elif import_record.file_type == "xlsx":
                headers, records = read_excel_file(uploaded_file)

            else:
                raise ValueError("Unsupported file type.")

        # Validate required columns.
        missing_columns = [
            column
            for column in REQUIRED_COLUMNS
            if column not in headers
        ]

        if missing_columns:
            raise ValueError(
                "Missing required columns: "
                + ", ".join(missing_columns)
            )

        import_record.total_rows = len(records)

        # Process each transaction row.
        for row_number, row in enumerate(records, start=2):

            try:

                with transaction.atomic():

                    organization = import_record.organization

                    # Validate transaction date.
                    transaction_date = parse_transaction_date(
                        row.get("transaction_date")
                    )

                    # Validate description.
                    description = str(
                        row.get("description") or ""
                    ).strip()

                    if not description:
                        raise ValueError(
                            "Description is required."
                        )

                    # Validate transaction amount.
                    try:
                        amount = Decimal(
                            str(row.get("amount")).strip()
                        )

                    except (InvalidOperation, ValueError):
                        raise ValueError(
                            "Invalid transaction amount."
                        )

                    if not amount.is_finite() or amount <= 0:
                        raise ValueError(
                            "Amount must be a positive number."
                        )

                    # Validate transaction type.
                    transaction_type = str(
                        row.get("transaction_type") or ""
                    ).strip().lower()

                    if transaction_type not in [
                        "revenue",
                        "expense"
                    ]:
                        raise ValueError(
                            "Transaction type must be revenue or expense."
                        )

                    # Validate currency.
                    currency = str(
                        row.get("currency") or ""
                    ).strip().upper()

                    if not currency:
                        raise ValueError(
                            "Currency is required."
                        )

                    # Validate financial account.
                    try:
                        account_id = int(
                            row.get("financial_account_id")
                        )

                    except (TypeError, ValueError):
                        raise ValueError(
                            "Invalid financial account ID."
                        )

                    account = FinancialAccount.objects.get(
                        id=account_id,
                        organization=organization,
                        is_active=True
                    )

                    if account.currency.upper() != currency:
                        raise ValueError(
                            "Currency does not match financial account."
                        )

                    # Validate optional branch.
                    branch = None
                    branch_id = row.get("branch_id")

                    if branch_id not in [None, ""]:

                        branch = Branch.objects.get(
                            id=int(branch_id),
                            organization=organization,
                            is_active=True
                        )

                    # Validate optional category or match optional category_name.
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
                    else:
                        raw_cat_name = str(
                            row.get("category_name") or ""
                        ).strip()
                        if raw_cat_name:
                            category = TransactionCategory.objects.filter(
                                organization=organization,
                                category_type=transaction_type,
                                is_active=True,
                                name__iexact=raw_cat_name,
                            ).first()

                        # Auto-suggest active category via DE categoriser if still unset.
                        if category is None:
                            category = resolve_import_category(
                                organization=organization,
                                description=description,
                                transaction_type=transaction_type,
                                amount=amount,
                                existing_category=None,
                            )

                    # Get optional reference number.
                    reference_number = str(
                        row.get("reference_number") or ""
                    ).strip()

                    # Check duplicate transaction.
                    is_duplicate = check_duplicate_transaction(
                        organization=organization,
                        account=account,
                        transaction_date=transaction_date,
                        description=description,
                        amount=amount,
                        transaction_type=transaction_type,
                        currency=currency,
                        reference_number=reference_number,
                    )

                    if is_duplicate:
                        exact_duplicates.append({
                            "row_number": row_number,
                            "description": description,
                            "amount": str(amount),
                        })
                        raise ValueError(
                            "Duplicate transaction detected."
                        )

                    # Create transaction.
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
                        reference_number=reference_number,
                        source="import",
                    )

                    valid_de_records.append({
                        "row_number": row_number,
                        "transaction_date": str(transaction_date),
                        "description": description,
                        "amount_in": str(amount) if transaction_type == "revenue" else "0.00",
                        "amount_out": str(amount) if transaction_type == "expense" else "0.00",
                        "category": category.name if category else "",
                        "needs_review": category is None,
                    })

                import_record.successful_rows += 1

            except Exception as exc:

                import_record.failed_rows += 1
                invalid_de_records.append({
                    "row_number": row_number,
                    "error": str(exc),
                })

                if len(errors) < 20:
                    errors.append(
                        f"Row {row_number}: {str(exc)}"
                    )

        # Compute DE quality report for observability/logging.
        try:
            _quality_report = build_import_quality_report(
                organisation_id=str(import_record.organization_id),
                valid_records=valid_de_records,
                invalid_records=invalid_de_records,
                exact_duplicates=exact_duplicates,
            )
            import_record._de_quality_report = _quality_report
        except Exception:
            pass

        # Update import status.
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

    # Save final import results.
    import_record.save()

    return import_record