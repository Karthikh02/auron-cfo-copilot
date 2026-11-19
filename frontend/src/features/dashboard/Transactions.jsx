
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import MainLayout from "../../components/layout/MainLayout";
import { apiRequest } from "../auth/AuthService";

function Transactions() {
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
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Convert API response into array
  const getList = (data) => {
    return Array.isArray(data) ? data : data.results || [];
  };

  // =====================================
  // FETCH TRANSACTIONS
  // =====================================

  const fetchTransactions = async () => {
    try {
      const data = await apiRequest("/transactions/");
      setTransactions(getList(data));
    } catch (err) {
      setError(err.message || "Failed to load transactions.");
    }
  };

  // =====================================
  // FETCH ACCOUNTS AND CATEGORIES
  // =====================================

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

  // =====================================
  // LOAD PAGE DATA
  // =====================================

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

  // =====================================
  // ACCOUNT CHANGE
  // =====================================

  const handleAccountChange = (accountId) => {
    setFinancialAccount(accountId);

    const selectedAccount = accounts.find(
      (account) => String(account.id) === String(accountId)
    );

    setCurrency(selectedAccount?.currency || "");
  };

  // =====================================
  // RESET FORM
  // =====================================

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
    setSuccess("");
  };

  // =====================================
  // EDIT TRANSACTION
  // =====================================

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

  // =====================================
  // SUBMIT TRANSACTION
  // =====================================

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
      if (editingId !== null) {
        // Update existing transaction
        await apiRequest(`/transactions/${editingId}/`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });

        setSuccess("Transaction updated successfully.");
      } else {
        // Create new transaction
        await apiRequest("/transactions/", {
          method: "POST",
          body: JSON.stringify(payload),
        });

        setSuccess("Transaction created successfully.");
      }

      resetForm();
      await fetchTransactions();
    } catch (err) {
      setError(err.message || "Failed to save transaction.");
    } finally {
      setSaving(false);
    }
  };

  // =====================================
  // MARK TRANSACTION AS REVIEWED
  // =====================================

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

  // =====================================
  // FILTER CATEGORIES
  // =====================================

  const filteredCategories = categories.filter(
    (item) =>
      item.category_type === transactionType &&
      item.is_active
  );

  // =====================================
  // FILTER TRANSACTIONS
  // =====================================

  const filteredTransactions = transactions.filter((item) => {
    const matchesType =
      filterType === "all" ||
      item.transaction_type === filterType;

    const matchesSearch =
      item.description
        ?.toLowerCase()
        .includes(searchTerm.toLowerCase()) ||
      item.reference_number
        ?.toLowerCase()
        .includes(searchTerm.toLowerCase());

    return matchesType && matchesSearch;
  });

  // =====================================
  // ACCOUNT NAME
  // =====================================

  const getAccountName = (accountId) => {
    const account = accounts.find(
      (item) => String(item.id) === String(accountId)
    );

    return account?.account_name || `Account #${accountId}`;
  };

  // =====================================
  // CATEGORY NAME
  // =====================================

  const getCategoryName = (categoryId) => {
    const selectedCategory = categories.find(
      (item) => String(item.id) === String(categoryId)
    );

    return selectedCategory?.name || "-";
  };

  if (!user) {
    return null;
  }

  return (
    <MainLayout
      user={user}
      onLogout={() => navigate("/", { replace: true })}
    >
      <div>
        <h1>Transactions Management</h1>

        <p>
          Manage your organization's revenue and expense transactions.
        </p>

        <button
          type="button"
          onClick={loadPageData}
          disabled={loading}
        >
          {loading ? "Refreshing..." : "Refresh Transactions"}
        </button>

        <hr />

        {/* ERROR AND SUCCESS MESSAGES */}

        {error && (
          <p style={{ color: "red" }}>
            {error}
          </p>
        )}

        {success && (
          <p style={{ color: "green" }}>
            {success}
          </p>
        )}

        {/* ADD / EDIT TRANSACTION FORM */}

        <h2>
          {editingId !== null
            ? "Edit Transaction"
            : "Add New Transaction"}
        </h2>

        <form onSubmit={handleSubmit}>
          <div>
            <label htmlFor="transactionType">
              Transaction Type
            </label>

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

          <div>
            <label htmlFor="financialAccount">
              Financial Account
            </label>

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

          <div>
            <label htmlFor="category">
              Category
            </label>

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

          <div>
            <label htmlFor="transactionDate">
              Transaction Date
            </label>

            <input
              id="transactionDate"
              type="date"
              value={transactionDate}
              onChange={(e) => setTransactionDate(e.target.value)}
              required
            />
          </div>

          <div>
            <label htmlFor="description">
              Description
            </label>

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

          <div>
            <label htmlFor="amount">
              Amount
            </label>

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

          <div>
            <label htmlFor="currency">
              Currency
            </label>

            <input
              id="currency"
              type="text"
              value={currency}
              readOnly
            />
          </div>

          <div>
            <label htmlFor="referenceNumber">
              Reference Number
            </label>

            <input
              id="referenceNumber"
              type="text"
              value={referenceNumber}
              onChange={(e) => setReferenceNumber(e.target.value)}
              placeholder="Enter reference number (optional)"
              maxLength={100}
            />
          </div>

          <br />

          <button type="submit" disabled={saving}>
            {saving
              ? "Saving..."
              : editingId !== null
              ? "Update Transaction"
              : "Add Transaction"}
          </button>

          {editingId !== null && (
            <button type="button" onClick={resetForm}>
              Cancel Edit
            </button>
          )}
        </form>

        <hr />

        {/* TRANSACTION LIST */}

        <h2>All Transactions</h2>

        <div>
          <label htmlFor="searchTransactions">
            Search Transactions
          </label>

          <input
            id="searchTransactions"
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search description or reference number"
          />
        </div>

        <div>
          <label htmlFor="filterType">
            Filter by Type
          </label>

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

        {loading ? (
          <p>Loading transactions...</p>
        ) : filteredTransactions.length === 0 ? (
          <p>No transactions found.</p>
        ) : (
          <table>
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

                  <td>{item.transaction_type}</td>

                  <td>{item.description}</td>

                  <td>
                    {getAccountName(item.financial_account)}
                  </td>

                  <td>
                    {getCategoryName(item.category)}
                  </td>

                  <td>
                    {item.currency} {item.amount}
                  </td>

                  <td>{item.reference_number || "-"}</td>

                  <td>{item.review_status}</td>

                  <td>
                    <button
                      type="button"
                      onClick={() => handleEdit(item)}
                    >
                      Edit
                    </button>

                    {item.review_status === "pending" && (
                      <button
                        type="button"
                        onClick={() => handleReview(item.id)}
                      >
                        Mark Reviewed
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <hr />

        <p>
          Total Transactions: {filteredTransactions.length}
        </p>
      </div>
    </MainLayout>
  );
}

export default Transactions;
