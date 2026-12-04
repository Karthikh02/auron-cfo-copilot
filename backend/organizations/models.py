
import uuid

from django.conf import settings
from django.db import models
from django.utils import timezone


# Organization Model
# Stores the main company or business information.

class Organization(models.Model):

    # Defines the possible company approval statuses.
    APPROVAL_STATUS = [
        ('pending', 'Pending'),
        ('approved', 'Approved'),
        ('rejected', 'Rejected'),
    ]

    # Basic organization details.
    name = models.CharField(max_length=255)
    business_type = models.CharField(max_length=100)
    industry = models.CharField(max_length=100)

    # Location and financial details.
    country = models.CharField(max_length=100)
    base_currency = models.CharField(max_length=10)
    financial_year_start = models.DateField()
    timezone = models.CharField(max_length=100)

    # Number of employees in the organization.
    employee_count = models.PositiveIntegerField(default=0)

    # Organization logo image.
    logo = models.ImageField(
        upload_to='organization_logos/',
        null=True,
        blank=True
    )

    # Main finance contact email.
    finance_contact = models.EmailField(blank=True)


    # Main user responsible for managing the organization.
    primary_administrator = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='primary_organizations'
    )


    # Company approval status.
    approval_status = models.CharField(
        max_length=20,
        choices=APPROVAL_STATUS,
        default='pending'
    )

    # Super Admin who approved the organization.
    approved_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='approved_organizations'
    )

    # Approval and rejection information.
    approved_at = models.DateTimeField(null=True, blank=True)
    rejection_reason = models.TextField(blank=True)

    # Record creation and update timestamps.
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    # Displays the organization name in Django Admin.
    def __str__(self):
        return self.name


#----------------------------------------------------#
# Branch Model
# Stores branch details belonging to an organization.
# One organization can have multiple branches.

class Branch(models.Model):

    # Connects each branch to its organization.
    organization = models.ForeignKey(
        Organization,
        on_delete=models.CASCADE,
        related_name='branches'
    )
     # Connect branch to a department.
    department = models.ForeignKey(
        "Department",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="branches"
    )

    # Branch information.
    branch_name = models.CharField(max_length=255)
    address = models.TextField()
    city = models.CharField(max_length=100)
    state = models.CharField(max_length=100)
    country = models.CharField(max_length=100)

    # Indicates whether the branch is currently active.
    is_active = models.BooleanField(default=True)

    # Record creation and update timestamps.
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    # Displays the branch name in Django Admin.
    def __str__(self):
        return self.branch_name


#----------------------------------------------------#
# Organization Financial Settings Model
# Stores financial configuration for each organization.
# One organization has one financial settings record.

class OrganizationFinancialSettings(models.Model):

    # Available salary payment frequencies.
    PAYROLL_FREQUENCY = [
        ('weekly', 'Weekly'),
        ('biweekly', 'Bi-weekly'),
        ('monthly', 'Monthly'),
    ]

    # Available budget planning periods.
    BUDGET_PERIOD = [
        ('monthly', 'Monthly'),
        ('quarterly', 'Quarterly'),
        ('yearly', 'Yearly'),
    ]

    # Available financial report frequencies.
    REPORT_FREQUENCY = [
        ('weekly', 'Weekly'),
        ('monthly', 'Monthly'),
        ('quarterly', 'Quarterly'),
    ]

    # Available financial report formats.
    REPORT_FORMAT = [
        ('pdf', 'PDF'),
        ('excel', 'Excel'),
        ('both', 'Both PDF and Excel'),
    ]

    # Connects financial settings to one organization.
    organization = models.OneToOneField(
        Organization,
        on_delete=models.CASCADE,
        related_name='financial_settings'
    )

    # How often employees receive their salaries.
    payroll_frequency = models.CharField(
        max_length=20,
        choices=PAYROLL_FREQUENCY,
        default='monthly'
    )

    # Number of days customers get to pay the organization.
    customer_payment_terms = models.PositiveIntegerField(default=30)

    # Number of days the organization gets to pay suppliers.
    supplier_payment_terms = models.PositiveIntegerField(default=15)

    # How often the organization prepares its budget.
    budget_period = models.CharField(
        max_length=20,
        choices=BUDGET_PERIOD,
        default='monthly'
    )

    # How often financial reports are generated.
    report_frequency = models.CharField(
        max_length=20,
        choices=REPORT_FREQUENCY,
        default='monthly'
    )

    # Preferred financial report file format.
    report_format = models.CharField(
        max_length=20,
        choices=REPORT_FORMAT,
        default='pdf'
    )

    # Record creation and update timestamps.
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    # Displays organization name with its financial settings.
    def __str__(self):
        return f"{self.organization.name} - Financial Settings"


#----------------------------------------------------#
# Financial Account Model
# Stores bank and cash account details for an organization.

class FinancialAccount(models.Model):

    # Available types of financial accounts.
    ACCOUNT_TYPES = [
        ('bank', 'Bank Account'),
        ('cash', 'Cash Account'),
    ]

    # Connects the financial account to an organization.
    organization = models.ForeignKey(
        Organization,
        on_delete=models.CASCADE,
        related_name='financial_accounts'
    )

    # Connects the account to a branch (optional).
    branch = models.ForeignKey(
        Branch,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='financial_accounts'
    )

    # Name of the account, for example HDFC Bank.
    account_name = models.CharField(max_length=150)

    # Type of account: Bank or Cash.
    account_type = models.CharField(
        max_length=20,
        choices=ACCOUNT_TYPES
    )

    # Bank name is optional for cash accounts.
    bank_name = models.CharField(
        max_length=150,
        blank=True
    )

    # Last few digits of the account number, not the full number.
    account_number_last4 = models.CharField(
        max_length=4,
        blank=True
    )

    # Currency used by this account.
    currency = models.CharField(max_length=10)

    # Whether this account is currently active.
    is_active = models.BooleanField(default=True)

    # Record creation and update timestamps.
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    # Displays the account name in Django Admin.
    def __str__(self):
        return self.account_name



#----------------------------------------------------#
# Opening Balance Model
# Stores the starting balance of a financial account.

class OpeningBalance(models.Model):

    # Connects the opening balance to a financial account.
    financial_account = models.ForeignKey(
        FinancialAccount,
        on_delete=models.CASCADE,
        related_name='opening_balances'
    )

    # Amount available in the account at the starting date.
    opening_amount = models.DecimalField(
        max_digits=15,
        decimal_places=2
    )

    # Date from which this opening balance is applicable.
    opening_date = models.DateField()

    # Currency of the opening balance.
    currency = models.CharField(max_length=10)

    # Record creation and update timestamps.
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    # Displays the account name and opening amount.
    def __str__(self):
        return f"{self.financial_account.account_name} - {self.opening_amount}"


#----------------------------------------------------#
# Transaction Category Model
# Stores revenue and expense categories for an organization.

class TransactionCategory(models.Model):

    # Available category types.
    CATEGORY_TYPES = [
        ('revenue', 'Revenue'),
        ('expense', 'Expense'),
    ]

    # Connects each category to an organization.
    organization = models.ForeignKey(
        Organization,
        on_delete=models.CASCADE,
        related_name='transaction_categories'
    )

    # Category name, for example Sales or Rent.
    name = models.CharField(max_length=150)

    # Identifies whether this is revenue or expense.
    category_type = models.CharField(
        max_length=20,
        choices=CATEGORY_TYPES
    )

    # Additional information about the category.
    description = models.TextField(blank=True)

    # Indicates whether the category is active.
    is_active = models.BooleanField(default=True)

    # Record creation and update timestamps.
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    # Displays the category name in Django Admin.
    def __str__(self):
        return f"{self.name} - {self.category_type}"


# Department Model
# Stores department details belonging to an organization.

class Department(models.Model):

    organization = models.ForeignKey(
        Organization,
        on_delete=models.CASCADE,
        related_name='departments'
    )

    name = models.CharField(max_length=150)

    description = models.TextField(blank=True)

    is_active = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)

    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return self.name


class OrganizationSubscription(models.Model):
    """Stores the organisation-level subscription plan, status, and AI usage."""

    PLAN_CHOICES = [
        ('free', 'Free'),
        ('demo', 'Demo'),
        ('starter', 'Starter'),
        ('growth', 'Growth'),
        ('business', 'Business'),
        ('enterprise', 'Enterprise'),
    ]

    STATUS_CHOICES = [
        ('active', 'Active'),
        ('expired', 'Expired'),
        ('cancelled', 'Cancelled'),
    ]

    organization = models.OneToOneField(
        Organization,
        on_delete=models.CASCADE,
        related_name='subscription',
    )
    plan = models.CharField(max_length=20, choices=PLAN_CHOICES, default='starter')
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='active')
    ai_questions_used = models.PositiveIntegerField(default=0)
    ai_usage_reset_at = models.DateTimeField(null=True, blank=True)
    started_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField(null=True, blank=True)
    razorpay_payment_id = models.CharField(max_length=120, blank=True, default='')
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.organization.name} ({self.plan} - {self.status})"


class DemoRequest(models.Model):
    """Stores public product demo requests submitted from the website navbar."""

    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('approved', 'Approved'),
        ('rejected', 'Rejected'),
    ]

    business_email = models.EmailField()
    full_name = models.CharField(max_length=150)
    company_name = models.CharField(max_length=255)
    phone_number = models.CharField(max_length=30)
    business_type = models.CharField(max_length=100, blank=True, default='')
    team_size = models.CharField(max_length=50, blank=True, default='')
    primary_focus = models.CharField(max_length=150, blank=True, default='')
    notes = models.TextField(blank=True, default='')

    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default='pending',
    )
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='reviewed_demo_requests',
    )
    reviewed_at = models.DateTimeField(null=True, blank=True)
    rejection_reason = models.TextField(blank=True, default='')

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.full_name} - {self.company_name} ({self.status})"

    @property
    def account_setup_status(self):
        try:
            setup = self.account_setup
        except DemoAccountSetup.DoesNotExist:
            return "Not provisioned"
        if setup.completed_at:
            return "Access activated"
        if setup.expires_at <= timezone.now():
            return "Setup expired"
        return "Setup sent"


class DemoAccountSetup(models.Model):
    """Single-use email setup link for an approved demo workspace."""

    demo_request = models.OneToOneField(
        DemoRequest,
        on_delete=models.CASCADE,
        related_name="account_setup",
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="demo_account_setups",
    )
    organization = models.ForeignKey(
        Organization,
        on_delete=models.CASCADE,
        related_name="demo_account_setups",
    )
    token = models.UUIDField(default=uuid.uuid4, unique=True, editable=False)
    requires_password_setup = models.BooleanField(default=True)
    expires_at = models.DateTimeField()
    completed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    @property
    def login_email(self):
        return self.user.email

    @property
    def access_status(self):
        if self.completed_at:
            return "Access activated"
        if self.expires_at <= timezone.now():
            return "Setup expired"
        if self.requires_password_setup:
            return "Password setup required"
        return "Workspace activation required"