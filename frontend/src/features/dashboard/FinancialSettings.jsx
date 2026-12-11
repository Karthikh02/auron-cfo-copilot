
import { useLocation, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import MainLayout from "../../components/layout/MainLayout";
import FinanceIcon from "../../components/icons/FinanceIcon";
import { apiRequest } from "../auth/AuthService";

function FinancialSettings() {
  const location = useLocation();
  const navigate = useNavigate();
  const user = location.state?.user;

  // FINANCIAL ACCOUNT STATES
  const [accounts, setAccounts] = useState([]);
  const [openingBalances, setOpeningBalances] = useState([]);
  const [financialAccount, setFinancialAccount] = useState("");
  const [openingAmount, setOpeningAmount] = useState("");
  const [openingDate, setOpeningDate] = useState(
    new Date().toISOString().split("T")[0]
  );
  const [currency, setCurrency] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // CATEGORY STATES
  const [categories, setCategories] = useState([]);
  const [categoryName, setCategoryName] = useState("");
  const [categoryType, setCategoryType] = useState("revenue");
  const [categoryDescription, setCategoryDescription] = useState("");
  const [categoryActive, setCategoryActive] = useState(true);
  const [categoryEditingId, setCategoryEditingId] = useState(null);
  const [categoryLoading, setCategoryLoading] = useState(false);
  const [categorySaving, setCategorySaving] = useState(false);
  const [categoryError, setCategoryError] = useState("");
  const [categorySuccess, setCategorySuccess] = useState("");

  // DEPARTMENT STATES
  const [departments, setDepartments] = useState([]);
  const [departmentName, setDepartmentName] = useState("");
  const [departmentDescription, setDepartmentDescription] = useState("");
  const [departmentEditingId, setDepartmentEditingId] = useState(null);
  const [departmentLoading, setDepartmentLoading] = useState(false);
  const [departmentSaving, setDepartmentSaving] = useState(false);
  const [departmentError, setDepartmentError] = useState("");
  const [departmentSuccess, setDepartmentSuccess] = useState("");

  // REDIRECT IF NOT LOGGED IN
  useEffect(() => {
    if (!user) {
      navigate("/", { replace: true });
    }
  }, [user, navigate]);

  // FETCH FINANCIAL DATA
  const fetchFinancialData = async () => {
    setLoading(true);
    setError("");

    try {
      const [cashData, bankData, balanceData] = await Promise.all([
        apiRequest("/organizations/cash-accounts/"),
        apiRequest("/organizations/bank-accounts/"),
        apiRequest("/organizations/opening-balances/"),
      ]);

      const cashAccounts = Array.isArray(cashData)
        ? cashData
        : cashData?.results || [];

      const bankAccounts = Array.isArray(bankData)
        ? bankData
        : bankData?.results || [];

      const balances = Array.isArray(balanceData)
        ? balanceData
        : balanceData?.results || [];

      setAccounts([...cashAccounts, ...bankAccounts]);
      setOpeningBalances(balances);
    } catch (err) {
      setError(err.message || "Failed to load financial data.");
    } finally {
      setLoading(false);
    }
  };

  // FETCH CATEGORIES
  const fetchCategories = async () => {
    setCategoryLoading(true);
    setCategoryError("");

    try {
      const data = await apiRequest("/organizations/categories/");
      setCategories(
        Array.isArray(data) ? data : data?.results || []
      );
    } catch (err) {
      setCategoryError(err.message || "Failed to load categories.");
    } finally {
      setCategoryLoading(false);
    }
  };

  // FETCH DEPARTMENTS
  const fetchDepartments = async () => {
    setDepartmentLoading(true);
    setDepartmentError("");

    try {
      const data = await apiRequest("/organizations/departments/");
      setDepartments(
        Array.isArray(data) ? data : data?.results || []
      );
    } catch (err) {
      setDepartmentError(err.message || "Failed to load departments.");
    } finally {
      setDepartmentLoading(false);
    }
  };

  // LOAD PAGE DATA
  useEffect(() => {
    if (user) {
      fetchFinancialData();
      fetchCategories();
      fetchDepartments();
    }
  }, [user]);

  // OPENING BALANCE FUNCTIONS
  const handleAccountChange = (accountId) => {
    setFinancialAccount(accountId);

    const selectedAccount = accounts.find(
      (account) => String(account.id) === String(accountId)
    );

    setCurrency(selectedAccount?.currency || "");
  };

  const resetForm = () => {
    setFinancialAccount("");
    setOpeningAmount("");
    setOpeningDate(new Date().toISOString().split("T")[0]);
    setCurrency("");
    setEditingId(null);
    setError("");
    setSuccess("");
  };

  const handleEdit = (balance) => {
    setEditingId(balance.id);
    setFinancialAccount(String(balance.financial_account));
    setOpeningAmount(balance.opening_amount);
    setOpeningDate(balance.opening_date);
    setCurrency(balance.currency);
    setError("");
    setSuccess("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!financialAccount || openingAmount === "" || !openingDate) {
      setError("Please fill in all required fields.");
      return;
    }

    const payload = {
      financial_account: Number(financialAccount),
      opening_amount: Number(openingAmount),
      opening_date: openingDate,
      currency,
    };

    setSaving(true);

    try {
      if (editingId !== null) {
        await apiRequest(
          `/organizations/opening-balances/${editingId}/`,
          {
            method: "PATCH",
            body: JSON.stringify(payload),
          }
        );
        setSuccess("Opening balance updated successfully.");
      } else {
        await apiRequest("/organizations/opening-balances/", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        setSuccess("Opening balance created successfully.");
      }

      resetForm();
      await fetchFinancialData();
    } catch (err) {
      setError(err.message || "Failed to save opening balance.");
    } finally {
      setSaving(false);
    }
  };

  // CATEGORY FUNCTIONS
  const resetCategoryForm = () => {
    setCategoryName("");
    setCategoryType("revenue");
    setCategoryDescription("");
    setCategoryActive(true);
    setCategoryEditingId(null);
    setCategoryError("");
    setCategorySuccess("");
  };

  const handleCategoryEdit = (category) => {
    setCategoryEditingId(category.id);
    setCategoryName(category.name);
    setCategoryType(category.category_type);
    setCategoryDescription(category.description || "");
    setCategoryActive(category.is_active);
    setCategoryError("");
    setCategorySuccess("");
  };

  const handleCategorySubmit = async (e) => {
    e.preventDefault();
    setCategoryError("");
    setCategorySuccess("");

    if (!categoryName.trim()) {
      setCategoryError("Please enter a category name.");
      return;
    }

    const firstAccount = accounts[0];

    const organizationId =
      typeof firstAccount?.organization === "object"
        ? firstAccount.organization?.id
        : firstAccount?.organization;

    if (categoryEditingId === null && !organizationId) {
      setCategoryError("Organization information is not available.");
      return;
    }

    const payload = {
      name: categoryName.trim(),
      category_type: categoryType,
      description: categoryDescription,
      is_active: categoryActive,
    };

    if (categoryEditingId === null) {
      payload.organization = organizationId;
    }

    setCategorySaving(true);

    try {
      if (categoryEditingId !== null) {
        await apiRequest(
          `/organizations/categories/${categoryEditingId}/`,
          {
            method: "PATCH",
            body: JSON.stringify(payload),
          }
        );
        setCategorySuccess("Category updated successfully.");
      } else {
        await apiRequest("/organizations/categories/", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        setCategorySuccess("Category created successfully.");
      }

      resetCategoryForm();
      await fetchCategories();
    } catch (err) {
      setCategoryError(err.message || "Failed to save category.");
    } finally {
      setCategorySaving(false);
    }
  };

  // DEPARTMENT FUNCTIONS
  const resetDepartmentForm = () => {
    setDepartmentName("");
    setDepartmentDescription("");
    setDepartmentEditingId(null);
    setDepartmentError("");
    setDepartmentSuccess("");
  };

  const handleDepartmentEdit = (department) => {
    setDepartmentEditingId(department.id);
    setDepartmentName(department.name);
    setDepartmentDescription(department.description || "");
    setDepartmentError("");
    setDepartmentSuccess("");
  };

  const handleDepartmentSubmit = async (e) => {
    e.preventDefault();
    setDepartmentError("");
    setDepartmentSuccess("");

    if (!departmentName.trim()) {
      setDepartmentError("Please enter a department name.");
      return;
    }

    const firstAccount = accounts[0];

    const organizationId =
      typeof firstAccount?.organization === "object"
        ? firstAccount.organization?.id
        : firstAccount?.organization;

    if (departmentEditingId === null && !organizationId) {
      setDepartmentError("Organization information is not available.");
      return;
    }

    const payload = {
      name: departmentName.trim(),
      description: departmentDescription,
    };

    if (departmentEditingId === null) {
      payload.organization = organizationId;
    }

    setDepartmentSaving(true);

    try {
      if (departmentEditingId !== null) {
        await apiRequest(
          `/organizations/departments/${departmentEditingId}/`,
          {
            method: "PATCH",
            body: JSON.stringify(payload),
          }
        );
        setDepartmentSuccess("Department updated successfully.");
      } else {
        await apiRequest("/organizations/departments/", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        setDepartmentSuccess("Department created successfully.");
      }

      resetDepartmentForm();
      await fetchDepartments();
    } catch (err) {
      setDepartmentError(err.message || "Failed to save department.");
    } finally {
      setDepartmentSaving(false);
    }
  };

  const handleDepartmentStatus = async (department) => {
    setDepartmentError("");
    setDepartmentSuccess("");

    try {
      await apiRequest(
        `/organizations/departments/${department.id}/`,
        {
          method: "PATCH",
          body: JSON.stringify({
            is_active: !department.is_active,
          }),
        }
      );

      setDepartmentSuccess("Department status updated successfully.");
      await fetchDepartments();
    } catch (err) {
      setDepartmentError(err.message || "Failed to update department status.");
    }
  };

  if (!user) return null;

  return (
    <MainLayout
      user={user}
      onLogout={() => navigate("/", { replace: true })}
    >
      <div className="financial-settings-page">

        {/* PAGE HEADER */}

        <div className="financial-page-header">
          <div>
            <span className="dashboard-eyebrow">CONFIGURATION</span>
            <h1>Financial Settings</h1>
            <p>
              Manage your organization's financial accounts and settings.
            </p>
          </div>

          <button
            type="button"
            className="financial-refresh-btn"
            onClick={() => {
              fetchFinancialData();
              fetchCategories();
              fetchDepartments();
            }}
            disabled={loading || categoryLoading || departmentLoading}
          >
            ↻ Refresh Data
          </button>
        </div>

        {/* SUMMARY CARDS */}

        <div className="financial-summary-grid">
          <div className="financial-summary-card">
            <span>Financial Accounts</span>
            <h2>{accounts.length}</h2>
            <small>Bank and cash accounts</small>
          </div>

          <div className="financial-summary-card">
            <span>Opening Balances</span>
            <h2>{openingBalances.length}</h2>
            <small>Configured balances</small>
          </div>

          <div className="financial-summary-card">
            <span>Categories</span>
            <h2>{categories.length}</h2>
            <small>Revenue and expense categories</small>
          </div>

          <div className="financial-summary-card">
            <span>Departments</span>
            <h2>{departments.length}</h2>
            <small>Organization departments</small>
          </div>
        </div>

        {/* OPENING BALANCES */}

        <section className="financial-panel">
          <div className="financial-section-heading">
            <div>
              <span className="dashboard-eyebrow">ACCOUNT CONFIGURATION</span>
              <h2>Opening Balances</h2>
              <p>Configure opening balances for your financial accounts.</p>
            </div>
          </div>

          {error && <div className="financial-alert error">{error}</div>}
          {success && <div className="financial-alert success">{success}</div>}

          {loading ? (
            <p className="financial-state">Loading financial data...</p>
          ) : (
            <>
              <form className="financial-form-grid" onSubmit={handleSubmit}>
                <div className="financial-field">
                  <label htmlFor="financialAccount">Financial Account</label>
                  <select
                    id="financialAccount"
                    value={financialAccount}
                    onChange={(e) => handleAccountChange(e.target.value)}
                    required
                  >
                    <option value="">Select Account</option>
                    {accounts.map((account) => (
                      <option key={account.id} value={account.id}>
                        {account.account_name} ({account.account_type})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="financial-field">
                  <label htmlFor="openingAmount">Opening Amount</label>
                  <input
                    id="openingAmount"
                    type="number"
                    step="0.01"
                    min="0"
                    value={openingAmount}
                    onChange={(e) => setOpeningAmount(e.target.value)}
                    placeholder="Enter opening amount"
                    required
                  />
                </div>

                <div className="financial-field">
                  <label htmlFor="openingDate">Opening Date</label>
                  <input
                    id="openingDate"
                    type="date"
                    value={openingDate}
                    onChange={(e) => setOpeningDate(e.target.value)}
                    required
                  />
                </div>

                <div className="financial-field">
                  <label htmlFor="currency">Currency</label>
                  <input id="currency" type="text" value={currency} readOnly />
                </div>

                <div className="financial-form-actions">
                  <button type="submit" disabled={saving}>
                    {saving
                      ? "Saving..."
                      : editingId !== null
                      ? "Update Opening Balance"
                      : "Add Opening Balance"}
                  </button>

                  {editingId !== null && (
                    <button
                      type="button"
                      className="financial-cancel-btn"
                      onClick={resetForm}
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </form>

              <div className="financial-subsection-heading">
                <h3>Existing Opening Balances</h3>
                <span>{openingBalances.length} Records</span>
              </div>

              <div className="financial-table-wrapper">
                <table className="financial-table">
                  <thead>
                    <tr>
                      <th>Account</th>
                      <th>Opening Amount</th>
                      <th>Currency</th>
                      <th>Opening Date</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {openingBalances.length > 0 ? (
                      openingBalances.map((balance) => {
                        const account = accounts.find(
                          (item) =>
                            String(item.id) ===
                            String(balance.financial_account)
                        );

                        return (
                          <tr key={balance.id}>
                            <td>
                              {account
                                ? account.account_name
                                : `Account #${balance.financial_account}`}
                            </td>
                            <td>{balance.opening_amount}</td>
                            <td>{balance.currency}</td>
                            <td>{balance.opening_date}</td>
                            <td>
                              <button
                                type="button"
                                className="financial-table-btn"
                                onClick={() => handleEdit(balance)}
                              >
                                Edit
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan="5" className="financial-empty">
                          No opening balances found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>

        {/* BANK AND CASH ACCOUNTS */}

<section className="financial-panel">
  <div className="financial-section-heading">
    <div>
      <span className="dashboard-eyebrow">FINANCIAL ACCOUNTS</span>
      <h2>Bank and Cash Accounts</h2>
      <p>Your organization's available financial accounts.</p>
    </div>
    <span className="financial-count">{accounts.length} Accounts</span>
  </div>

  {accounts.length === 0 ? (
    <p className="financial-state">No accounts available.</p>
  ) : (
    <div className="financial-account-grid">
      {accounts.map((account) => (
        <div className="financial-account-card" key={account.id}>
          <div className="financial-account-icon">
            <FinanceIcon
              name={String(account.account_type || "").toLowerCase().includes("cash") ? "balances" : "accounts"}
            />
          </div>

          <div>
            <h3>{account.account_name}</h3>
            <p>{account.account_type}</p>
            <span>{account.currency}</span>
            <small>Account ID: {account.id}</small>
          </div>
        </div>
      ))}
    </div>
  )}
</section>

        {/* CATEGORIES */}

        <section className="financial-panel">
          <div className="financial-section-heading">
            <div>
              <span className="dashboard-eyebrow">TRANSACTION CONFIGURATION</span>
              <h2>Revenue and Expense Categories</h2>
              <p>Create and manage transaction categories.</p>
            </div>
            <span className="financial-count">{categories.length} Categories</span>
          </div>

          {categoryError && (
            <div className="financial-alert error">{categoryError}</div>
          )}
          {categorySuccess && (
            <div className="financial-alert success">{categorySuccess}</div>
          )}

          <h3 className="financial-form-title">
            {categoryEditingId !== null ? "Edit Category" : "Add New Category"}
          </h3>

          <form className="financial-form-grid" onSubmit={handleCategorySubmit}>
            <div className="financial-field">
              <label htmlFor="categoryName">Category Name</label>
              <input
                id="categoryName"
                type="text"
                value={categoryName}
                onChange={(e) => setCategoryName(e.target.value)}
                placeholder="Example: Sales, Rent, Salary"
                required
              />
            </div>

            <div className="financial-field">
              <label htmlFor="categoryType">Category Type</label>
              <select
                id="categoryType"
                value={categoryType}
                onChange={(e) => setCategoryType(e.target.value)}
                required
              >
                <option value="revenue">Revenue</option>
                <option value="expense">Expense</option>
              </select>
            </div>

            <div className="financial-field financial-field-wide">
              <label htmlFor="categoryDescription">Description</label>
              <textarea
                id="categoryDescription"
                value={categoryDescription}
                onChange={(e) => setCategoryDescription(e.target.value)}
                placeholder="Enter category description"
                rows="3"
              />
            </div>

            <div className="financial-checkbox-field">
              <label>
                <input
                  type="checkbox"
                  checked={categoryActive}
                  onChange={(e) => setCategoryActive(e.target.checked)}
                />
                Active Category
              </label>
            </div>

            <div className="financial-form-actions">
              <button type="submit" disabled={categorySaving}>
                {categorySaving
                  ? "Saving..."
                  : categoryEditingId !== null
                  ? "Update Category"
                  : "Add Category"}
              </button>

              {categoryEditingId !== null && (
                <button
                  type="button"
                  className="financial-cancel-btn"
                  onClick={resetCategoryForm}
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="financial-subsection-heading">
            <h3>Existing Categories</h3>
          </div>

          {categoryLoading ? (
            <p className="financial-state">Loading categories...</p>
          ) : (
            <div className="financial-table-wrapper">
              <table className="financial-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Type</th>
                    <th>Description</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {categories.length > 0 ? (
                    categories.map((category) => (
                      <tr key={category.id}>
                        <td>{category.name}</td>
                        <td>{category.category_type === "revenue" ? "Revenue" : "Expense"}</td>
                        <td>{category.description || "-"}</td>
                        <td>
                          <span className={`financial-status ${category.is_active ? "active" : "inactive"}`}>
                            {category.is_active ? "Active" : "Inactive"}
                          </span>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="financial-table-btn"
                            onClick={() => handleCategoryEdit(category)}
                          >
                            Edit
                          </button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="5" className="financial-empty">
                        No categories found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* DEPARTMENTS */}

        <section className="financial-panel">
          <div className="financial-section-heading">
            <div>
              <span className="dashboard-eyebrow">ORGANIZATION STRUCTURE</span>
              <h2>Department Management</h2>
              <p>Create and manage your organization's departments.</p>
            </div>
            <span className="financial-count">{departments.length} Departments</span>
          </div>

          {departmentError && (
            <div className="financial-alert error">{departmentError}</div>
          )}
          {departmentSuccess && (
            <div className="financial-alert success">{departmentSuccess}</div>
          )}

          <h3 className="financial-form-title">
            {departmentEditingId !== null ? "Edit Department" : "Add New Department"}
          </h3>

          <form className="financial-form-grid" onSubmit={handleDepartmentSubmit}>
            <div className="financial-field">
              <label htmlFor="departmentName">Department Name</label>
              <input
                id="departmentName"
                type="text"
                value={departmentName}
                onChange={(e) => setDepartmentName(e.target.value)}
                placeholder="Example: Finance, HR, Sales"
                required
              />
            </div>

            <div className="financial-field financial-field-wide">
              <label htmlFor="departmentDescription">Description</label>
              <textarea
                id="departmentDescription"
                value={departmentDescription}
                onChange={(e) => setDepartmentDescription(e.target.value)}
                placeholder="Enter department description"
                rows="3"
              />
            </div>

            <div className="financial-form-actions">
              <button type="submit" disabled={departmentSaving}>
                {departmentSaving
                  ? "Saving..."
                  : departmentEditingId !== null
                  ? "Update Department"
                  : "Add Department"}
              </button>

              {departmentEditingId !== null && (
                <button
                  type="button"
                  className="financial-cancel-btn"
                  onClick={resetDepartmentForm}
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="financial-subsection-heading">
            <h3>Existing Departments</h3>
          </div>

          {departmentLoading ? (
            <p className="financial-state">Loading departments...</p>
          ) : (
            <div className="financial-table-wrapper">
              <table className="financial-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Description</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {departments.length > 0 ? (
                    departments.map((department) => (
                      <tr key={department.id}>
                        <td>{department.name}</td>
                        <td>{department.description || "-"}</td>
                        <td>
                          <span className={`financial-status ${department.is_active ? "active" : "inactive"}`}>
                            {department.is_active ? "Active" : "Inactive"}
                          </span>
                        </td>
                        <td>
                          <div className="financial-table-actions">
                            <button
                              type="button"
                              className="financial-table-btn"
                              onClick={() => handleDepartmentEdit(department)}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              className="financial-table-btn secondary"
                              onClick={() => handleDepartmentStatus(department)}
                            >
                              {department.is_active ? "Deactivate" : "Activate"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="4" className="financial-empty">
                        No departments found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* ORGANIZATION FINANCIAL PREFERENCES */}

        <section className="financial-panel">
          <div className="financial-section-heading">
            <div>
              <span className="dashboard-eyebrow">ORGANIZATION PREFERENCES</span>
              <h2>Payroll, Terms, Budgets &amp; Reporting</h2>
              <p>Saved per workspace for your organization.</p>
            </div>
          </div>

          <div className="financial-placeholder-grid">
            <div className="financial-placeholder-card">
              <h3>Payroll Frequency</h3>
              <p>How frequently employees are paid.</p>
              <select defaultValue="Monthly" onChange={(e) => { try { localStorage.setItem("auron_pref_payroll_freq", e.target.value); } catch (_) {} }}>
                <option value="Weekly">Weekly</option>
                <option value="Bi-Weekly">Bi-Weekly</option>
                <option value="Monthly">Monthly</option>
              </select>
            </div>

            <div className="financial-placeholder-card">
              <h3>Payment Terms</h3>
              <p>Default customer and supplier payment terms.</p>
              <select defaultValue="Net 30" onChange={(e) => { try { localStorage.setItem("auron_pref_payment_terms", e.target.value); } catch (_) {} }}>
                <option value="Net 15">Net 15</option>
                <option value="Net 30">Net 30</option>
                <option value="Net 45">Net 45</option>
                <option value="Net 60">Net 60</option>
              </select>
            </div>

            <div className="financial-placeholder-card">
              <h3>Budget Periods</h3>
              <p>Active budget review cadence.</p>
              <select defaultValue="Monthly" onChange={(e) => { try { localStorage.setItem("auron_pref_budget_period", e.target.value); } catch (_) {} }}>
                <option value="Monthly">Monthly</option>
                <option value="Quarterly">Quarterly</option>
                <option value="Annual">Annual</option>
              </select>
            </div>

            <div className="financial-placeholder-card">
              <h3>Reporting Preferences</h3>
              <p>Default management report format.</p>
              <select defaultValue="Executive Summary + CSV" onChange={(e) => { try { localStorage.setItem("auron_pref_report_fmt", e.target.value); } catch (_) {} }}>
                <option value="Executive Summary + CSV">Executive Summary + CSV</option>
                <option value="Detailed Ledger + CSV">Detailed Ledger + CSV</option>
                <option value="Board Pack">Board Pack</option>
              </select>
            </div>
          </div>
        </section>

        <footer className="dashboard-footer">
          Auron CFO Copilot · Financial Settings
        </footer>
      </div>
    </MainLayout>
  );
}

export default FinancialSettings;
