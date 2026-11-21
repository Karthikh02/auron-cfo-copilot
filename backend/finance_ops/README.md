# Finance Operations API

This app adds organisation-scoped MVP registers for receivables, payables, payroll summaries and budgets. It deliberately stores no invented/sample financial values.

## Migration

```bash
python manage.py migrate
```

## Organisation context

All endpoints require an authenticated user and an approved organisation. Pass the active organisation ID in `X-Organisation-ID`. The user must have an active `OrganisationMembership` for that organisation (platform superusers are allowed).

## Endpoints

- `GET /api/finance/records/?type=receivable|payable|payroll|budget`
- `POST /api/finance/records/`
- `PATCH /api/finance/records/<id>/`
- `DELETE /api/finance/records/<id>/`
- `GET /api/finance/analytics/` — current-month transactions and finance-register aggregates
- `POST /api/finance/simulator/` — revenue/expense percentage scenario against current-month transactions
- `GET /api/finance/alerts/` — overdue and next-seven-day receivable/payable items
- `GET /api/finance/reports/export/?type=receivable|payable|payroll|budget|all&period=YYYY-MM` — CSV register export

Create/update payload fields include `record_type`, `name`, `reference`, `document_date`, `due_date`, `period`, `department`, `category`, `amount`, `paid_amount`, `headcount`, `status`, and optional `branch`. `organization` is required on create and is checked against the active organisation context.

## MVP scope and limitations

- Receivables and payables share a common financial-document register. `paid_amount` supports recording collections/payments and calculating outstanding balances; there is not yet a separate payment ledger or allocation workflow.
- Payroll is a period-level summary register, not employee-level payroll processing, payslips, tax calculations or bank disbursements.
- Budgets are period/category registers. Actual expense is aggregated from recorded expense transactions for the budget month; category matching is used when a category is supplied.
- Simulator currently applies revenue and expense percentage changes to current-month transaction totals. It does not model dated cash movement, collection-delay schedules or persist scenario versions.
- Alerts cover receivable/payable due dates only; they are generated on request and are not a background notification service.
- Reports export the finance registers as CSV. PDF/Excel financial statements and full transaction-ledger report packs are not part of this MVP.
- The existing AI Assistant endpoint is connected in the frontend; its answer coverage depends on the existing `ai_assistant` service implementation and configured dependencies.
