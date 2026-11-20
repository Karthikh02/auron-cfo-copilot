from datetime import date, datetime
from decimal import Decimal
from enum import Enum
from typing import Optional
from pydantic import BaseModel, Field


class RecordStatus(str, Enum):
    VALID = "valid"
    INVALID = "invalid"
    DUPLICATE_EXACT = "duplicate_exact"
    DUPLICATE_REVIEW = "duplicate_review"
    NEEDS_CATEGORISATION = "needs_categorisation"


class DataOrigin(str, Enum):
    IMPORTED = "imported"
    MANUALLY_ENTERED = "manually_entered"
    ESTIMATED_FORECASTED = "estimated_forecasted"
    SCENARIO_BASED = "scenario_based"


class LineageMetadata(BaseModel):
    organisation_id: str
    import_job_id: str
    source_file_id: str
    source_file_name: str
    source_type: str
    source_row_number: int
    imported_at: datetime = Field(default_factory=datetime.utcnow)
    data_origin: DataOrigin = DataOrigin.IMPORTED
    validation_status: RecordStatus = RecordStatus.VALID
    error_reason: Optional[str] = None


class NormalisedTransaction(LineageMetadata):
    transaction_id: Optional[str] = None
    account_id: str
    transaction_date: date
    description: str
    reference_number: Optional[str] = None
    amount_in: Decimal = Field(default=Decimal("0.00"), max_digits=15, decimal_places=2)
    amount_out: Decimal = Field(default=Decimal("0.00"), max_digits=15, decimal_places=2)
    currency: str = "INR"
    category: Optional[str] = None
    is_non_operating: bool = False  # True for own-account transfers, loans, tax, refunds
    department: Optional[str] = None
    branch: Optional[str] = None


class ReceivableInvoice(LineageMetadata):
    invoice_number: str
    customer_name: str
    invoice_date: date
    due_date: date
    expected_collection_date: Optional[date] = None
    total_amount: Decimal = Field(..., max_digits=15, decimal_places=2)
    received_amount: Decimal = Field(default=Decimal("0.00"), max_digits=15, decimal_places=2)
    outstanding_amount: Decimal = Field(..., max_digits=15, decimal_places=2)
    currency: str = "INR"
    status: str  # unpaid, partial, paid, overdue


class PayableBill(LineageMetadata):
    bill_number: str
    supplier_name: str
    bill_date: date
    due_date: date
    expected_payment_date: Optional[date] = None
    total_amount: Decimal = Field(..., max_digits=15, decimal_places=2)
    paid_amount: Decimal = Field(default=Decimal("0.00"), max_digits=15, decimal_places=2)
    outstanding_amount: Decimal = Field(..., max_digits=15, decimal_places=2)
    currency: str = "INR"
    category: Optional[str] = None
    department: Optional[str] = None
    is_recurring: bool = False


class PayrollSummary(LineageMetadata):
    pay_period_month: str  # e.g., "2026-12"
    payment_date: date
    department: Optional[str] = None
    headcount: int
    fixed_cost: Decimal = Field(..., max_digits=15, decimal_places=2)
    variable_cost: Decimal = Field(default=Decimal("0.00"), max_digits=15, decimal_places=2)
    employer_contributions: Decimal = Field(default=Decimal("0.00"), max_digits=15, decimal_places=2)
    total_payroll_cost: Decimal = Field(..., max_digits=15, decimal_places=2)
    currency: str = "INR"


class BudgetLine(LineageMetadata):
    budget_period: str  # e.g., "2026-12" or "FY2026-27"
    department: Optional[str] = None
    category: str
    budget_type: str  # "revenue" or "expense"
    budgeted_amount: Decimal = Field(..., max_digits=15, decimal_places=2)
    currency: str = "INR"