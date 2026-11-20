-- Auron CFO Copilot - Core Data Engineering & Financial Tables (PostgreSQL)
-- Enforces tenant isolation (organisation_id), DECIMAL(15,2) monetary precision, and full lineage[cite: 6].

CREATE TABLE IF NOT EXISTS import_jobs (
    import_job_id VARCHAR(32) PRIMARY KEY,
    organisation_id UUID NOT NULL,
    source_file_id VARCHAR(32) NOT NULL,
    source_file_name VARCHAR(255) NOT NULL,
    source_type VARCHAR(50) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'completed',
    total_rows INT NOT NULL DEFAULT 0,
    valid_rows INT NOT NULL DEFAULT 0,
    invalid_rows INT NOT NULL DEFAULT 0,
    duplicate_rows INT NOT NULL DEFAULT 0,
    imported_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS transactions (
    transaction_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organisation_id UUID NOT NULL,
    account_id VARCHAR(100) NOT NULL,
    transaction_date DATE NOT NULL,
    description TEXT NOT NULL,
    reference_number VARCHAR(150),
    amount_in NUMERIC(15, 2) NOT NULL DEFAULT 0.00,
    amount_out NUMERIC(15, 2) NOT NULL DEFAULT 0.00,
    currency CHAR(3) NOT NULL DEFAULT 'INR',
    category VARCHAR(100),
    is_non_operating BOOLEAN NOT NULL DEFAULT FALSE,
    is_recurring BOOLEAN NOT NULL DEFAULT FALSE,
    needs_review BOOLEAN NOT NULL DEFAULT FALSE,
    department VARCHAR(100),
    branch VARCHAR(100),
    data_origin VARCHAR(30) NOT NULL DEFAULT 'imported',
    import_job_id VARCHAR(32) REFERENCES import_jobs(import_job_id),
    source_file_id VARCHAR(32),
    source_row_number INT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_transactions_org_date ON transactions (organisation_id, transaction_date);
CREATE INDEX idx_transactions_org_cat ON transactions (organisation_id, category);

CREATE TABLE IF NOT EXISTS invoices_receivable (
    invoice_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organisation_id UUID NOT NULL,
    invoice_number VARCHAR(100) NOT NULL,
    customer_name VARCHAR(255) NOT NULL,
    invoice_date DATE NOT NULL,
    due_date DATE NOT NULL,
    expected_collection_date DATE,
    total_amount NUMERIC(15, 2) NOT NULL,
    received_amount NUMERIC(15, 2) NOT NULL DEFAULT 0.00,
    outstanding_amount NUMERIC(15, 2) NOT NULL,
    currency CHAR(3) NOT NULL DEFAULT 'INR',
    status VARCHAR(30) NOT NULL DEFAULT 'unpaid',
    import_job_id VARCHAR(32) REFERENCES import_jobs(import_job_id),
    source_row_number INT,
    UNIQUE (organisation_id, invoice_number)
);

CREATE INDEX idx_ar_org_due ON invoices_receivable (organisation_id, due_date);

CREATE TABLE IF NOT EXISTS bills_payable (
    bill_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organisation_id UUID NOT NULL,
    bill_number VARCHAR(100) NOT NULL,
    supplier_name VARCHAR(255) NOT NULL,
    bill_date DATE NOT NULL,
    due_date DATE NOT NULL,
    expected_payment_date DATE,
    category VARCHAR(100),
    department VARCHAR(100),
    total_amount NUMERIC(15, 2) NOT NULL,
    paid_amount NUMERIC(15, 2) NOT NULL DEFAULT 0.00,
    outstanding_amount NUMERIC(15, 2) NOT NULL,
    is_recurring BOOLEAN NOT NULL DEFAULT FALSE,
    currency CHAR(3) NOT NULL DEFAULT 'INR',
    status VARCHAR(30) NOT NULL DEFAULT 'unpaid',
    import_job_id VARCHAR(32) REFERENCES import_jobs(import_job_id),
    source_row_number INT,
    UNIQUE (organisation_id, bill_number)
);

CREATE INDEX idx_ap_org_due ON bills_payable (organisation_id, due_date);

CREATE TABLE IF NOT EXISTS payroll_summaries (
    payroll_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organisation_id UUID NOT NULL,
    pay_period_month VARCHAR(7) NOT NULL,
    payment_date DATE NOT NULL,
    department VARCHAR(100),
    headcount INT NOT NULL,
    fixed_cost NUMERIC(15, 2) NOT NULL,
    variable_cost NUMERIC(15, 2) NOT NULL DEFAULT 0.00,
    employer_contributions NUMERIC(15, 2) NOT NULL DEFAULT 0.00,
    total_payroll_cost NUMERIC(15, 2) NOT NULL,
    currency CHAR(3) NOT NULL DEFAULT 'INR',
    import_job_id VARCHAR(32) REFERENCES import_jobs(import_job_id),
    source_row_number INT
);

CREATE INDEX idx_payroll_org_period ON payroll_summaries (organisation_id, pay_period_month);