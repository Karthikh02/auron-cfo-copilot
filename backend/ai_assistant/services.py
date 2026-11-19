
from decimal import Decimal

from django.db.models import Sum, Q
from django.utils import timezone

from organizations.models import FinancialAccount, OpeningBalance
from transactions.models import Transaction

from .models import AIConversation, AIMessage, AISourceReference


class AICFOAssistantService:
    """
    Processes AI CFO questions using actual organisation
    financial records.
    """

    @staticmethod
    def process_query(organisation, user, question, conversation=None):

        # Create a new conversation if one does not exist.
        if not conversation:
            title = question[:30] + "..." if len(question) > 30 else question

            conversation = AIConversation.objects.create(
                organisation=organisation,
                user=user,
                title=title
            )

        else:
            # Prevent using another user's conversation.
            if (
                conversation.organisation_id != organisation.id
                or conversation.user_id != user.id
            ):
                raise ValueError("Invalid conversation access.")

        # Save the user's question.
        AIMessage.objects.create(
            conversation=conversation,
            sender="user",
            content=question
        )

        lower_q = question.lower()

        sources = []

        # Handle cash and bank balance questions.
        if any(word in lower_q for word in [
            "cash", "bank", "balance", "position"
        ]):

            today = timezone.localdate()

            accounts = FinancialAccount.objects.filter(
                organization=organisation,
                is_active=True
            ).order_by("account_name")

            account_results = []
            unavailable_accounts = []

            for account in accounts:

                # Get the latest opening balance.
                opening_balance = OpeningBalance.objects.filter(
                    financial_account=account,
                    opening_date__lte=today
                ).order_by(
                    "-opening_date",
                    "-created_at"
                ).first()

                if not opening_balance:
                    unavailable_accounts.append(account.account_name)
                    continue

                # Calculate transactions after the opening date.
                transactions = Transaction.objects.filter(
                    organization=organisation,
                    financial_account=account,
                    transaction_date__gte=opening_balance.opening_date,
                    transaction_date__lte=today,
                    currency=opening_balance.currency
                )

                totals = transactions.aggregate(
                    total_revenue=Sum(
                        "amount",
                        filter=Q(transaction_type="revenue")
                    ),
                    total_expenses=Sum(
                        "amount",
                        filter=Q(transaction_type="expense")
                    )
                )

                revenue = totals["total_revenue"] or Decimal("0.00")
                expenses = totals["total_expenses"] or Decimal("0.00")

                current_balance = (
                    opening_balance.opening_amount
                    + revenue
                    - expenses
                )

                account_results.append({
                    "account": account,
                    "opening_balance": opening_balance,
                    "revenue": revenue,
                    "expenses": expenses,
                    "current_balance": current_balance
                })

            if account_results:

                answer_lines = [
                    f"Current financial account balances for {organisation.name}:"
                ]

                # Display each account separately.
                for result in account_results:

                    account = result["account"]
                    opening = result["opening_balance"]

                    answer_lines.append(
                        f"{account.account_name} "
                        f"({account.account_type}): "
                        f"{result['current_balance']:,.2f} "
                        f"{opening.currency}. "
                        f"Opening balance: {opening.opening_amount:,.2f}, "
                        f"Revenue: {result['revenue']:,.2f}, "
                        f"Expenses: {result['expenses']:,.2f}."
                    )

                    # Save the source reference.
                    sources.append({
                        "source_type": "account",
                        "source_id": str(account.id),
                        "reference_label": account.account_name,
                        "snippet": (
                            f"Opening balance: {opening.opening_amount:,.2f} "
                            f"{opening.currency}; "
                            f"Revenue: {result['revenue']:,.2f}; "
                            f"Expenses: {result['expenses']:,.2f}; "
                            f"Current balance: "
                            f"{result['current_balance']:,.2f}."
                        )
                    })

                if unavailable_accounts:
                    answer_lines.append(
                        "Opening balance is unavailable for: "
                        + ", ".join(unavailable_accounts)
                        + "."
                    )

                answer_text = "\n".join(answer_lines)

            else:
                answer_text = (
                    f"No verified opening balance records are available "
                    f"for the active financial accounts of {organisation.name}. "
                    "Please add opening balances before requesting current "
                    "account balances."
                )

        # Payroll information is not yet connected.
        elif "payroll" in lower_q or "salary" in lower_q:

            answer_text = (
                "Payroll calculations are not available yet because "
                "the payroll records module is not connected to the "
                "AI assistant. No estimated payroll figures will be shown."
            )

        # Handle unsupported questions.
        else:

            answer_text = (
                f"I can currently retrieve financial account balances "
                f"for {organisation.name} using recorded opening balances "
                "and transactions. Payroll, receivables, payables and "
                "financial forecasts are not yet connected."
            )

        # Save the assistant response.
        assistant_message = AIMessage.objects.create(
            conversation=conversation,
            sender="assistant",
            content=answer_text
        )

        # Save source references.
        for source in sources:

            AISourceReference.objects.create(
                message=assistant_message,
                source_type=source["source_type"],
                source_id=source["source_id"],
                reference_label=source["reference_label"],
                snippet=source["snippet"]
            )

        return conversation
