# Auron CFO Copilot - Developer Handover

## 1. Architecture Summary
- Frontend: React + Vite (src/features/auth, src/features/dashboard, src/components/layout) using centralized apiRequest with CSRF and X-Organisation-ID handling.
- Backend: Django + DRF across accounts, organizations, imports, transactions, finance_ops, ai_assistant, and reports.
- Data Engine: auron-cfo-data-engine (schemas, ingestion, validation, deduplication, categorisation, lineage, db_writer, service, and analytics).

## 2. Verification & Test Status
- Backend: python manage.py check and python manage.py test passing.
- Data Engine: python -m pytest passing.
- Frontend: npm run build passing.

## 3. Mandatory December Payroll Scenario
- Formula: Opening Cash + Expected Collections - Monthly Payroll - Supplier Bills - Other Expenses = Projected Closing Cash.
- Reference case: 5,00,000 + 2,00,000 - 3,00,000 - 1,00,000 - 50,000 = 2,50,000 (collection delay / 50% collections / +10% payroll scenarios evaluated without mutating actual records).

## 4. Security, Environment & Known Limitations
- Never commit real secrets; copy .env.example values into local environment variables.
- Phase 2 external bank/accounting/CRM/invoice sync and webhooks require provider credentials and approval.
- AI CFO Assistant explains deterministic backend metrics and should not be treated as a guarantee or payment executor.
