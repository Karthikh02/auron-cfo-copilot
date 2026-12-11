
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import MainLayout from "../../components/layout/MainLayout";
import FinanceIcon from "../../components/icons/FinanceIcon";
import { apiRequest } from "../auth/AuthService";

function Transactions() {
  const [connections, setConnections] = useState([]);
  const [syncingId, setSyncingId] = useState(null);
  const location = useLocation();
  const navigate = useNavigate();

  const user = location.state?.user;

  // Data states
  const [transactions, setTransactions] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [categories, setCategories] = useState([]);

  // Form states
  const [editingId, setEditingId] = useState(null);
  const [transactionType, setTransactionType] = useState("revenue");
  const [financialAccount, setFinancialAccount] = useState("");
  const [category, setCategory] = useState("");
  const [transactionDate, setTransactionDate] = useState(
    new Date().toISOString().split("T")[0]
  );
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("");
  const [referenceNumber, setReferenceNumber] = useState("");

  // Other states
  const [searchTerm, setSearchTerm] = useState("");
  const [filterType, setFilterType] = useState("all");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Convert API response into array
  const getList = (data) => {
    return Array.isArray(data) ? data : data?.results || [];
  };

  const getOrganizationId = () => {
    const firstOrg = Array.isArray(user?.organizations) ? user.organizations[0] : null;
    return user?.organization_id || user?.organisation_id || firstOrg?.organization_id || firstOrg?.id || localStorage.getItem("organization_id") || "2";
  };

  const formatConnectorDate = (val) => {
    if (!val) return "Never";
    const d = new Date(val);
    return Number.isNaN(d.getTime()) ? String(val) : d.toLocaleString("en-GB");
  };

  const fetchConnections = async () => {
    const orgId = String(getOrganizationId());
    const data = await apiRequest(`/imports/connections/?organization_id=${encodeURIComponent(orgId)}`, { headers: { "X-Organisation-ID": orgId } });
    const list = getList(data);
    setConnections(list);
    return list;
  };

  // Fetch transactions
  const fetchTransactions = async () => {
    try {
      const data = await apiRequest("/transactions/");
      setTransactions(getList(data));
    } catch (err) {
      setError(err.message || "Failed to load transactions.");
    }
  };

  // Fetch accounts and categories
  const fetchFormData = async () => {
    try {
      const [cashData, bankData, categoryData] = await Promise.all([
        apiRequest("/organizations/cash-accounts/"),
        apiRequest("/organizations/bank-accounts/"),
        apiRequest("/organizations/categories/"),
      ]);

      const cashAccounts = getList(cashData);
      const bankAccounts = getList(bankData);

      setAccounts([...cashAccounts, ...bankAccounts]);
      setCategories(getList(categoryData));
    } catch (err) {
      setError(err.message || "Failed to load accounts and categories.");
    }
  };

  // Load page data
  const loadPageData = async () => {
    setLoading(true);
    setError("");

    await Promise.all([
      fetchTransactions(),
      fetchFormData(),
    ]);

    setLoading(false);
  };

  useEffect(() => {
    if (!user) {
      navigate("/", { replace: true });
      return;
    }

    loadPageData();
  }, [user, navigate]);

  // Account change
  const handleAccountChange = (accountId) => {
    setFinancialAccount(accountId);

    const selectedAccount = accounts.find(
      (account) => String(account.id) === String(accountId)
    );

    setCurrency(selectedAccount?.currency || "");
  };

  // Reset form
  const resetForm = () => {
    setEditingId(null);
    setTransactionType("revenue");
    setFinancialAccount("");
    setCategory("");
    setTransactionDate(new Date().toISOString().split("T")[0]);
    setDescription("");
    setAmount("");
    setCurrency("");
    setReferenceNumber("");
    setError("");
  };

  // Edit transaction
  const handleEdit = (transaction) => {
    setEditingId(transaction.id);
    setTransactionType(transaction.transaction_type);
    setFinancialAccount(String(transaction.financial_account));
    setCategory(
      transaction.category ? String(transaction.category) : ""
    );
    setTransactionDate(transaction.transaction_date);
    setDescription(transaction.description);
    setAmount(transaction.amount);
    setCurrency(transaction.currency);
    setReferenceNumber(transaction.reference_number || "");

    setError("");
    setSuccess("");

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  // Submit transaction
  const handleSubmit = async (e) => {
    e.preventDefault();

    setError("");
    setSuccess("");

    if (
      !financialAccount ||
      !transactionDate ||
      !description.trim() ||
      !amount ||
      Number(amount) <= 0
    ) {
      setError("Please complete all required fields correctly.");
      return;
    }

    const selectedAccount = accounts.find(
      (account) => String(account.id) === String(financialAccount)
    );

    if (!selectedAccount) {
      setError("Please select a valid financial account.");
      return;
    }

    const organizationId =
      typeof selectedAccount.organization === "object"
        ? selectedAccount.organization?.id
        : selectedAccount.organization;

    if (!organizationId) {
      setError("Organization information is not available.");
      return;
    }

    const payload = {
      organization: organizationId,
      financial_account: Number(financialAccount),
      category: category ? Number(category) : null,
      transaction_type: transactionType,
      transaction_date: transactionDate,
      description: description.trim(),
      amount: Number(amount),
      currency: currency,
      reference_number: referenceNumber.trim(),
    };

    setSaving(true);

    try {
      const isEditing = editingId !== null;

      if (isEditing) {
        await apiRequest(`/transactions/${editingId}/`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest("/transactions/", {
          method: "POST",
          body: JSON.stringify(payload),
        });
      }

      resetForm();

      setSuccess(
        isEditing
          ? "Transaction updated successfully."
          : "Transaction created successfully."
      );

      await fetchTransactions();
    } catch (err) {
      setError(err.message || "Failed to save transaction.");
    } finally {
      setSaving(false);
    }
  };

  // Mark transaction as reviewed
  const handleReview = async (transactionId) => {
    setError("");
    setSuccess("");

    try {
      await apiRequest(`/transactions/${transactionId}/review/`, {
        method: "POST",
      });

      setSuccess("Transaction reviewed successfully.");
      await fetchTransactions();
    } catch (err) {
      setError(err.message || "Failed to review transaction.");
    }
  };

  // Delete transaction
  const handleDelete = async (transactionId) => {
    const confirmDelete = window.confirm(
      "Are you sure you want to delete this transaction?"
    );

    if (!confirmDelete) return;

    setError("");
    setSuccess("");
    setDeletingId(transactionId);

    try {
      await apiRequest(`/transactions/${transactionId}/`, {
        method: "DELETE",
      });

      setSuccess("Transaction deleted successfully.");

      if (editingId === transactionId) {
        resetForm();
      }

      await fetchTransactions();
    } catch (err) {
      setError(err.message || "Failed to delete transaction.");
    } finally {
      setDeletingId(null);
    }
  };

  // Filter categories by transaction type
  const filteredCategories = categories.filter(
    (item) =>
      item.category_type === transactionType &&
      item.is_active
  );

  // Filter transactions
  const filteredTransactions = transactions.filter((item) => {
    const matchesType =
      filterType === "all" ||
      item.transaction_type === filterType;

    const search = searchTerm.toLowerCase();

    const matchesSearch =
      item.description?.toLowerCase().includes(search) ||
      item.reference_number?.toLowerCase().includes(search);

    return matchesType && matchesSearch;
  });

  // Account name
  const getAccountName = (accountId) => {
    const account = accounts.find(
      (item) => String(item.id) === String(accountId)
    );

    return account?.account_name || `Account #${accountId}`;
  };

  // Category name
  const getCategoryName = (categoryId) => {
    const selectedCategory = categories.find(
      (item) => String(item.id) === String(categoryId)
    );

    return selectedCategory?.name || "-";
  };

  // Summary values
  const revenueCount = transactions.filter(
    (item) => item.transaction_type === "revenue"
  ).length;

  const expenseCount = transactions.filter(
    (item) => item.transaction_type === "expense"
  ).length;

  const pendingCount = transactions.filter(
    (item) => item.review_status === "pending"
  ).length;

  if (!user) {
    return null;
  }

  return (
    <MainLayout
      user={user}
      onLogout={() => navigate("/", { replace: true })}
    >
      <div className="transactions-page">

        {/* PAGE HEADER */}

        <div className="transactions-header">
          <div>
            <span className="dashboard-eyebrow">
              FINANCIAL MANAGEMENT
            </span>
            <h1>Transactions</h1>
            <p>
              Manage your organization's revenue and expense transactions.
            </p>
          </div>

          <button
            type="button"
            className="transactions-refresh-btn"
            onClick={loadPageData}
            disabled={loading}
          >
            {loading ? "Refreshing..." : "↻ Refresh"}
          </button>
        </div>

        {/* ALERT MESSAGES */}

        {error && (
          <div className="transactions-alert error">
            {error}
          </div>
        )}

        {success && (
          <div className="transactions-alert success">
            {success}
          </div>
        )}

        {/* SUMMARY CARDS */}

        <section className="transactions-summary-grid">
          <div className="transactions-summary-card">
            <div className="transactions-summary-top">
              <span>Total Transactions</span>
              <span className="transactions-summary-icon"><FinanceIcon name="transactions" /></span>
            </div>
            <h2>{transactions.length}</h2>
            <p>All recorded transactions</p>
          </div>

          <div className="transactions-summary-card">
            <div className="transactions-summary-top">
              <span>Revenue</span>
              <span className="transactions-summary-icon revenue"><FinanceIcon name="revenue" /></span>
            </div>
            <h2>{revenueCount}</h2>
            <p>Revenue transactions</p>
          </div>

          <div className="transactions-summary-card">
            <div className="transactions-summary-top">
              <span>Expenses</span>
              <span className="transactions-summary-icon expense"><FinanceIcon name="expenses" /></span>
            </div>
            <h2>{expenseCount}</h2>
            <p>Expense transactions</p>
          </div>

          <div className="transactions-summary-card">
            <div className="transactions-summary-top">
              <span>Pending Review</span>
              <span className="transactions-summary-icon pending"><FinanceIcon name="pending" /></span>
            </div>
            <h2>{pendingCount}</h2>
            <p>Awaiting review</p>
          </div>
        </section>

        {/* ADD / EDIT FORM */}

        <section className="transactions-form-card">
          <div className="transactions-section-heading">
            <div>
              <span className="dashboard-eyebrow">
                TRANSACTION ENTRY
              </span>
              <h2>
                {editingId !== null
                  ? "Edit Transaction"
                  : "Add New Transaction"}
              </h2>
              <p>Enter the details of your financial transaction.</p>
            </div>

            {editingId !== null && (
              <span className="transactions-edit-badge">
                Editing Transaction
              </span>
            )}
          </div>

          <form onSubmit={handleSubmit}>
            <div className="transactions-form-grid">

              <div className="transactions-field">
                <label htmlFor="transactionType">Transaction Type *</label>
                <select
                  id="transactionType"
                  value={transactionType}
                  onChange={(e) => {
                    setTransactionType(e.target.value);
                    setCategory("");
                  }}
                  required
                >
                  <option value="revenue">Revenue</option>
                  <option value="expense">Expense</option>
                </select>
              </div>

              <div className="transactions-field">
                <label htmlFor="financialAccount">Financial Account *</label>
                <select
                  id="financialAccount"
                  value={financialAccount}
                  onChange={(e) => handleAccountChange(e.target.value)}
                  required
                >
                  <option value="">Select Account</option>
                  {accounts
                    .filter((account) => account.is_active)
                    .map((account) => (
                      <option key={account.id} value={account.id}>
                        {account.account_name} ({account.account_type})
                      </option>
                    ))}
                </select>
              </div>

              <div className="transactions-field">
                <label htmlFor="category">Category</label>
                <select
                  id="category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  <option value="">Select Category (Optional)</option>
                  {filteredCategories.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="transactions-field">
                <label htmlFor="transactionDate">Transaction Date *</label>
                <input
                  id="transactionDate"
                  type="date"
                  value={transactionDate}
                  onChange={(e) => setTransactionDate(e.target.value)}
                  required
                />
              </div>

              <div className="transactions-field transactions-field-wide">
                <label htmlFor="description">Description *</label>
                <input
                  id="description"
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Enter transaction description"
                  maxLength={255}
                  required
                />
              </div>

              <div className="transactions-field">
                <label htmlFor="amount">Amount *</label>
                <input
                  id="amount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="Enter amount"
                  required
                />
              </div>

              <div className="transactions-field">
                <label htmlFor="currency">Currency</label>
                <input
                  id="currency"
                  type="text"
                  value={currency}
                  readOnly
                  placeholder="Select an account first"
                />
              </div>

              <div className="transactions-field transactions-field-wide">
                <label htmlFor="referenceNumber">Reference Number</label>
                <input
                  id="referenceNumber"
                  type="text"
                  value={referenceNumber}
                  onChange={(e) => setReferenceNumber(e.target.value)}
                  placeholder="Enter reference number (optional)"
                  maxLength={100}
                />
              </div>
            </div>

            <div className="transactions-form-actions">
              <button
                type="submit"
                className="transactions-primary-btn"
                disabled={saving}
              >
                {saving
                  ? "Saving..."
                  : editingId !== null
                  ? "Update Transaction"
                  : "Add Transaction"}
              </button>

              {editingId !== null && (
                <button
                  type="button"
                  className="transactions-cancel-btn"
                  onClick={() => {
                    resetForm();
                    setSuccess("");
                  }}
                >
                  Cancel Edit
                </button>
              )}
            </div>
          </form>
        </section>

        <section className="imports-card" style={{ marginTop: "1.5rem" }}>
  <h2>Provider Integrations & Manual Sync</h2>
  <p className="imports-subtitle">Manage approved accounting, invoice, CRM, and bank feed connectors.</p>
  <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginBottom: "1rem" }}>
    <button type="button" className="btn-secondary" onClick={async () => { try { const org = getOrganizationId(); const d = await apiRequest(`/imports/connections/?organization_id=${encodeURIComponent(org)}`, { headers: { "X-Organisation-ID": String(org) } }); setConnections(Array.isArray(d.connections) ? d.connections : (Array.isArray(d) ? d : [])); setSuccess("Connections refreshed."); } catch (e) { setError(e.message || "Failed to load connections"); } }}>Refresh Connections</button>
    <button type="button" className="btn-primary" onClick={async () => { try { const org = getOrganizationId(); localStorage.setItem("organization_id", String(org)); await apiRequest("/imports/connections/", { method: "POST", headers: { "X-Organisation-ID": String(org) }, body: JSON.stringify({ organization_id: Number(org) || org, provider_type: "accounting", provider_name: "zoho_books", display_label: "Zoho Books", credential_ref: "vault://zoho/token" }) }); const d = await apiRequest(`/imports/connections/?organization_id=${encodeURIComponent(org)}`, { headers: { "X-Organisation-ID": String(org) } }); setConnections(Array.isArray(d.connections) ? d.connections : (Array.isArray(d) ? d : [])); setSuccess("Connection created."); } catch (e) { setError(e.message || "Failed to create connection"); } }}>+ Add Zoho Books Connector</button>
  </div>
  {connections.length > 0 && (
    <div className="table-responsive">
      <table className="imports-table">
        <thead><tr><th>Provider</th><th>Type</th><th>Approval</th><th>Last Synced</th><th>Action</th></tr></thead>
        <tbody>
          {connections.map((c) => (
            <tr key={c.id}>
              <td>{c.display_label || c.provider_name}</td>
              <td>{c.provider_type}</td>
              <td>{c.approval_status}</td>
              <td>{c.last_synced_at ? formatConnectorDate(c.last_synced_at) : "Never"}</td>
              <td><button type="button" className="btn-secondary" disabled={syncingId === c.id} onClick={async () => { setSyncingId(c.id); try { const org = getOrganizationId(); const r = await apiRequest(`/imports/connections/${c.id}/sync/`, { method: "POST", headers: { "X-Organisation-ID": String(org) }, body: JSON.stringify({ records: [] }) }); await Promise.all([fetchConnections(), fetchTransactions()]); setSuccess(`Sync ${r.status}: ${r.records_ingested ?? 0} record(s).`); } catch (e) { setError(e.message || "Sync blocked or failed"); } finally { setSyncingId(null); } }}>{syncingId === c.id ? "Syncing..." : "Sync Now"}</button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )}
</section>

        {/* TRANSACTION LIST */}

        <section className="transactions-list-card">
          <div className="transactions-section-heading">
            <div>
              <span className="dashboard-eyebrow">
                FINANCIAL RECORDS
              </span>
              <h2>All Transactions</h2>
              <p>Search, filter and review your recorded transactions.</p>
            </div>

            <span className="transactions-record-count">
              {filteredTransactions.length} Records
            </span>
          </div>

          {/* SEARCH AND FILTER */}

          <div className="transactions-toolbar">
            <div className="transactions-search">
              <label htmlFor="searchTransactions">Search Transactions</label>
              <input
                id="searchTransactions"
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search description or reference number"
              />
            </div>

            <div className="transactions-filter">
              <label htmlFor="filterType">Transaction Type</label>
              <select
                id="filterType"
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
              >
                <option value="all">All Transactions</option>
                <option value="revenue">Revenue</option>
                <option value="expense">Expense</option>
              </select>
            </div>
          </div>

          {/* TABLE */}

          {loading ? (
            <div className="transactions-empty-state">
              Loading transactions...
            </div>
          ) : filteredTransactions.length === 0 ? (
            <div className="transactions-empty-state">
              <FinanceIcon name="transactions" />
              <h3>No transactions found</h3>
              <p>Try changing your search or filter.</p>
            </div>
          ) : (
            <div className="transactions-table-wrapper">
              <table className="transactions-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Type</th>
                    <th>Description</th>
                    <th>Account</th>
                    <th>Category</th>
                    <th>Amount</th>
                    <th>Reference</th>
                    <th>Review Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredTransactions.map((item) => (
                    <tr key={item.id}>
                      <td>{item.transaction_date}</td>

                      <td>
                        <span
                          className={`transaction-type-badge ${item.transaction_type}`}
                        >
                          {item.transaction_type}
                        </span>
                      </td>

                      <td className="transaction-description">
                        {item.description}
                      </td>

                      <td>{getAccountName(item.financial_account)}</td>

                      <td>{getCategoryName(item.category)}</td>

                      <td className="transaction-amount">
                        {item.currency} {item.amount}
                      </td>

                      <td>{item.reference_number || "-"}</td>

                      <td>
                        <span
                          className={`transaction-status-badge ${
                            item.review_status === "pending"
                              ? "pending"
                              : "reviewed"
                          }`}
                        >
                          {item.review_status || "Unknown"}
                        </span>
                      </td>

                      <td>
                        <div className="transaction-action-buttons">
                          <button
                            type="button"
                            className="transaction-edit-btn"
                            onClick={() => handleEdit(item)}
                          >
                            Edit
                          </button>

                          <button
                            type="button"
                            className="transaction-delete-btn"
                            onClick={() => handleDelete(item.id)}
                            disabled={deletingId === item.id}
                          >
                            {deletingId === item.id ? "Deleting..." : "Delete"}
                          </button>

                          {item.review_status === "pending" && (
                            <button
                              type="button"
                              className="transaction-review-btn"
                              onClick={() => handleReview(item.id)}
                            >
                              Mark Reviewed
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="transactions-list-footer">
            Showing {filteredTransactions.length} of {transactions.length} transactions
          </div>
        </section>

        <footer className="dashboard-footer">
          Auron CFO Copilot · Transactions Management
        </footer>
      </div>
    </MainLayout>
  );
}

export default Transactions;
