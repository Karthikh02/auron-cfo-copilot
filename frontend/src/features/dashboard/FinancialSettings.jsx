
import { useLocation, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import MainLayout from "../../components/layout/MainLayout";
import { apiRequest } from "../auth/AuthService";

function FinancialSettings() {
  const location = useLocation();
  const navigate = useNavigate();
  const user = location.state?.user;

  // ==========================================
  // FINANCIAL ACCOUNT STATES
  // ==========================================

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

  // ==========================================
  // CATEGORY STATES
  // ==========================================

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

  // ==========================================
  // DEPARTMENT STATES
  // ==========================================

  const [departments, setDepartments] = useState([]);
  const [departmentName, setDepartmentName] = useState("");
  const [departmentDescription, setDepartmentDescription] = useState("");

  const [departmentEditingId, setDepartmentEditingId] = useState(null);
  const [departmentLoading, setDepartmentLoading] = useState(false);
  const [departmentSaving, setDepartmentSaving] = useState(false);

  const [departmentError, setDepartmentError] = useState("");
  const [departmentSuccess, setDepartmentSuccess] = useState("");

  // ==========================================
  // REDIRECT IF USER IS NOT LOGGED IN
  // ==========================================

  useEffect(() => {
    if (!user) {
      navigate("/", { replace: true });
    }
  }, [user, navigate]);

  // ==========================================
  // FETCH FINANCIAL DATA
  // ==========================================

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
        : cashData.results || [];

      const bankAccounts = Array.isArray(bankData)
        ? bankData
        : bankData.results || [];

      const balances = Array.isArray(balanceData)
        ? balanceData
        : balanceData.results || [];

      setAccounts([...cashAccounts, ...bankAccounts]);
      setOpeningBalances(balances);
    } catch (err) {
      setError(err.message || "Failed to load financial data.");
    } finally {
      setLoading(false);
    }
  };

  // ==========================================
  // FETCH CATEGORIES
  // ==========================================

  const fetchCategories = async () => {
    setCategoryLoading(true);
    setCategoryError("");

    try {
      const data = await apiRequest("/organizations/categories/");

      setCategories(
        Array.isArray(data) ? data : data.results || []
      );
    } catch (err) {
      setCategoryError(
        err.message || "Failed to load categories."
      );
    } finally {
      setCategoryLoading(false);
    }
  };

  // ==========================================
  // FETCH DEPARTMENTS
  // ==========================================

  const fetchDepartments = async () => {
    setDepartmentLoading(true);
    setDepartmentError("");

    try {
      const data = await apiRequest("/organizations/departments/");

      setDepartments(
        Array.isArray(data) ? data : data.results || []
      );
    } catch (err) {
      setDepartmentError(
        err.message || "Failed to load departments."
      );
    } finally {
      setDepartmentLoading(false);
    }
  };

  // ==========================================
  // LOAD DATA WHEN PAGE OPENS
  // ==========================================

  useEffect(() => {
    if (user) {
      fetchFinancialData();
      fetchCategories();
      fetchDepartments();
    }
  }, [user]);

  // ==========================================
  // OPENING BALANCE FUNCTIONS
  // ==========================================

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

  // ==========================================
  // CATEGORY FUNCTIONS
  // ==========================================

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
      setCategoryError(
        "Organization information is not available."
      );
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
      setCategoryError(
        err.message || "Failed to save category."
      );
    } finally {
      setCategorySaving(false);
    }
  };

  // ==========================================
  // DEPARTMENT FUNCTIONS
  // ==========================================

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
      setDepartmentError(
        "Organization information is not available."
      );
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
      setDepartmentError(
        err.message || "Failed to save department."
      );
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

      setDepartmentSuccess(
        "Department status updated successfully."
      );

      await fetchDepartments();
    } catch (err) {
      setDepartmentError(
        err.message || "Failed to update department status."
      );
    }
  };

  // ==========================================
  // RETURN UI
  // ==========================================

  if (!user) return null;

  return (
    <MainLayout
      user={user}
      onLogout={() => navigate("/", { replace: true })}
    >
      <h1>Financial Settings</h1>

      {/* ======================================
          OPENING BALANCES
      ====================================== */}

      <section>
        <h2>Opening Balances</h2>

        <p>
          Configure the opening balance for your cash and bank accounts.
        </p>

        {error && (
          <p><strong>Error:</strong> {error}</p>
        )}

        {success && (
          <p><strong>Success:</strong> {success}</p>
        )}

        {loading ? (
          <p>Loading financial data...</p>
        ) : (
          <>
            <form onSubmit={handleSubmit}>
              <div>
                <label htmlFor="financialAccount">
                  Financial Account
                </label>

                <select
                  id="financialAccount"
                  value={financialAccount}
                  onChange={(e) =>
                    handleAccountChange(e.target.value)
                  }
                  required
                >
                  <option value="">Select Account</option>

                  {accounts.map((account) => (
                    <option
                      key={account.id}
                      value={account.id}
                    >
                      {account.account_name} ({account.account_type})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="openingAmount">
                  Opening Amount
                </label>

                <input
                  id="openingAmount"
                  type="number"
                  step="0.01"
                  min="0"
                  value={openingAmount}
                  onChange={(e) =>
                    setOpeningAmount(e.target.value)
                  }
                  placeholder="Enter opening amount"
                  required
                />
              </div>

              <div>
                <label htmlFor="openingDate">
                  Opening Date
                </label>

                <input
                  id="openingDate"
                  type="date"
                  value={openingDate}
                  onChange={(e) =>
                    setOpeningDate(e.target.value)
                  }
                  required
                />
              </div>

              <div>
                <label htmlFor="currency">Currency</label>

                <input
                  id="currency"
                  type="text"
                  value={currency}
                  readOnly
                />
              </div>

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
                  onClick={resetForm}
                >
                  Cancel Edit
                </button>
              )}
            </form>

            <h3>Existing Opening Balances</h3>

            {openingBalances.length === 0 ? (
              <p>No opening balances found.</p>
            ) : (
              <table>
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
                  {openingBalances.map((balance) => {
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
                            onClick={() => handleEdit(balance)}
                          >
                            Edit
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </>
        )}
      </section>

      <hr />

      {/* ======================================
          BANK AND CASH ACCOUNTS
      ====================================== */}

      <section>
        <h2>Bank and Cash Accounts</h2>

        <p>
          Manage your organization's bank and cash accounts.
        </p>

        {accounts.length === 0 ? (
          <p>No accounts available.</p>
        ) : (
          <ul>
            {accounts.map((account) => (
              <li key={account.id}>
                {account.account_name} - {account.account_type} -{" "}
                {account.currency}
              </li>
            ))}
          </ul>
        )}
      </section>

      <hr />

      {/* ======================================
          REVENUE AND EXPENSE CATEGORIES
      ====================================== */}

      <section>
        <h2>Revenue and Expense Categories</h2>

        <p>
          Create and manage your organization's transaction categories.
        </p>

        {categoryError && (
          <p><strong>Error:</strong> {categoryError}</p>
        )}

        {categorySuccess && (
          <p><strong>Success:</strong> {categorySuccess}</p>
        )}

        <h3>
          {categoryEditingId !== null
            ? "Edit Category"
            : "Add New Category"}
        </h3>

        <form onSubmit={handleCategorySubmit}>
          <div>
            <label htmlFor="categoryName">
              Category Name
            </label>

            <input
              id="categoryName"
              type="text"
              value={categoryName}
              onChange={(e) =>
                setCategoryName(e.target.value)
              }
              placeholder="Example: Sales, Rent, Salary"
              required
            />
          </div>

          <div>
            <label htmlFor="categoryType">
              Category Type
            </label>

            <select
              id="categoryType"
              value={categoryType}
              onChange={(e) =>
                setCategoryType(e.target.value)
              }
              required
            >
              <option value="revenue">Revenue</option>
              <option value="expense">Expense</option>
            </select>
          </div>

          <div>
            <label htmlFor="categoryDescription">
              Description
            </label>

            <textarea
              id="categoryDescription"
              value={categoryDescription}
              onChange={(e) =>
                setCategoryDescription(e.target.value)
              }
              placeholder="Enter category description"
            />
          </div>

          <div>
            <label>
              <input
                type="checkbox"
                checked={categoryActive}
                onChange={(e) =>
                  setCategoryActive(e.target.checked)
                }
              />
              Active Category
            </label>
          </div>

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
              onClick={resetCategoryForm}
            >
              Cancel Edit
            </button>
          )}
        </form>

        <h3>Existing Categories</h3>

        {categoryLoading ? (
          <p>Loading categories...</p>
        ) : categories.length === 0 ? (
          <p>No categories found.</p>
        ) : (
          <table>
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
              {categories.map((category) => (
                <tr key={category.id}>
                  <td>{category.name}</td>

                  <td>
                    {category.category_type === "revenue"
                      ? "Revenue"
                      : "Expense"}
                  </td>

                  <td>{category.description || "-"}</td>

                  <td>
                    {category.is_active ? "Active" : "Inactive"}
                  </td>

                  <td>
                    <button
                      type="button"
                      onClick={() =>
                        handleCategoryEdit(category)
                      }
                    >
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <hr />

      {/* ======================================
          DEPARTMENT MANAGEMENT
      ====================================== */}

      <section>
        <h2>Department Management</h2>

        <p>
          Create and manage departments within your organization.
        </p>

        {departmentError && (
          <p><strong>Error:</strong> {departmentError}</p>
        )}

        {departmentSuccess && (
          <p><strong>Success:</strong> {departmentSuccess}</p>
        )}

        <h3>
          {departmentEditingId !== null
            ? "Edit Department"
            : "Add New Department"}
        </h3>

        <form onSubmit={handleDepartmentSubmit}>
          <div>
            <label htmlFor="departmentName">
              Department Name
            </label>

            <input
              id="departmentName"
              type="text"
              value={departmentName}
              onChange={(e) =>
                setDepartmentName(e.target.value)
              }
              placeholder="Example: Finance, HR, Sales"
              required
            />
          </div>

          <div>
            <label htmlFor="departmentDescription">
              Description
            </label>

            <textarea
              id="departmentDescription"
              value={departmentDescription}
              onChange={(e) =>
                setDepartmentDescription(e.target.value)
              }
              placeholder="Enter department description"
            />
          </div>

          <button
            type="submit"
            disabled={departmentSaving}
          >
            {departmentSaving
              ? "Saving..."
              : departmentEditingId !== null
              ? "Update Department"
              : "Add Department"}
          </button>

          {departmentEditingId !== null && (
            <button
              type="button"
              onClick={resetDepartmentForm}
            >
              Cancel Edit
            </button>
          )}
        </form>

        <h3>Existing Departments</h3>

        {departmentLoading ? (
          <p>Loading departments...</p>
        ) : departments.length === 0 ? (
          <p>No departments found.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Description</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {departments.map((department) => (
                <tr key={department.id}>
                  <td>{department.name}</td>

                  <td>{department.description || "-"}</td>

                  <td>
                    {department.is_active ? "Active" : "Inactive"}
                  </td>

                  <td>
                    <button
                      type="button"
                      onClick={() =>
                        handleDepartmentEdit(department)
                      }
                    >
                      Edit
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        handleDepartmentStatus(department)
                      }
                    >
                      {department.is_active
                        ? "Deactivate"
                        : "Activate"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <hr />

      {/* ======================================
          REMAINING FINANCIAL SETTINGS
      ====================================== */}

      <section>
        <h2>Payroll Frequency</h2>
        <p>
          Configure how frequently employees are paid.
        </p>
      </section>

      <section>
        <h2>Payment Terms</h2>
        <p>
          Configure customer and supplier payment terms.
        </p>
      </section>

      <section>
        <h2>Budget Periods</h2>
        <p>
          Configure your organization's budget periods.
        </p>
      </section>

      <section>
        <h2>Reporting Preferences</h2>
        <p>
          Configure financial reporting preferences.
        </p>
      </section>

    </MainLayout>
  );
}

export default FinancialSettings;
