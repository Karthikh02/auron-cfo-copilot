
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import MainLayout from "../../components/layout/MainLayout";
import { apiRequest } from "../auth/AuthService";

function Categories() {
  const location = useLocation();
  const navigate = useNavigate();

  const user = location.state?.user;
  const organizationId = user?.organizations?.[0]?.organization_id;

  const [categories, setCategories] = useState([]);

  const [editingId, setEditingId] = useState(null);
  const [name, setName] = useState("");
  const [categoryType, setCategoryType] = useState("revenue");
  const [description, setDescription] = useState("");

  const [searchTerm, setSearchTerm] = useState("");
  const [filterType, setFilterType] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const getList = (data) => {
    return Array.isArray(data) ? data : data?.results || [];
  };

  // FETCH CATEGORIES

  const fetchCategories = async () => {
    setLoading(true);
    setError("");

    try {
      const data = await apiRequest("/organizations/categories/");
      const categoryList = getList(data);

      const organizationCategories = categoryList.filter((item) => {
        const itemOrganizationId =
          typeof item.organization === "object"
            ? item.organization?.id
            : item.organization;

        return String(itemOrganizationId) === String(organizationId);
      });

      setCategories(organizationCategories);
    } catch (err) {
      setError(err.message || "Failed to load categories.");
    } finally {
      setLoading(false);
    }
  };

  // LOAD PAGE

  useEffect(() => {
    if (!user) {
      navigate("/", { replace: true });
      return;
    }

    if (!organizationId) {
      setError("Organization information is not available.");
      return;
    }

    fetchCategories();
  }, [user, organizationId, navigate]);

  // RESET FORM

  const resetForm = () => {
    setEditingId(null);
    setName("");
    setCategoryType("revenue");
    setDescription("");
  };

  // EDIT CATEGORY

  const handleEdit = (item) => {
    setEditingId(item.id);
    setName(item.name);
    setCategoryType(item.category_type);
    setDescription(item.description || "");

    setError("");
    setSuccess("");

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  // ADD / UPDATE CATEGORY

  const handleSubmit = async (e) => {
    e.preventDefault();

    setError("");
    setSuccess("");

    if (!name.trim()) {
      setError("Please enter a category name.");
      return;
    }

    if (!organizationId) {
      setError("Organization information is not available.");
      return;
    }

    const payload = {
      name: name.trim(),
      category_type: categoryType,
      description: description.trim(),
    };

    if (editingId === null) {
      payload.organization = organizationId;
    }

    setSaving(true);

    try {
      if (editingId !== null) {
        await apiRequest(`/organizations/categories/${editingId}/`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });

        setSuccess("Category updated successfully.");
      } else {
        await apiRequest("/organizations/categories/", {
          method: "POST",
          body: JSON.stringify(payload),
        });

        setSuccess("Category created successfully.");
      }

      resetForm();
      await fetchCategories();
    } catch (err) {
      setError(err.message || "Failed to save category.");
    } finally {
      setSaving(false);
    }
  };

  // ACTIVATE / DEACTIVATE

  const handleStatusChange = async (item) => {
    setError("");
    setSuccess("");

    const updatedStatus = !item.is_active;

    try {
      await apiRequest(`/organizations/categories/${item.id}/`, {
        method: "PATCH",
        body: JSON.stringify({
          is_active: updatedStatus,
        }),
      });

      setSuccess(
        updatedStatus
          ? "Category activated successfully."
          : "Category deactivated successfully."
      );

      await fetchCategories();
    } catch (err) {
      setError(err.message || "Failed to update category status.");
    }
  };

  // FILTER CATEGORIES

  const filteredCategories = categories.filter((item) => {
    const matchesSearch = item.name
      ?.toLowerCase()
      .includes(searchTerm.toLowerCase());

    const matchesType =
      filterType === "all" || item.category_type === filterType;

    const matchesStatus =
      filterStatus === "all" ||
      (filterStatus === "active" && item.is_active) ||
      (filterStatus === "inactive" && !item.is_active);

    return matchesSearch && matchesType && matchesStatus;
  });

  const activeCount = categories.filter((item) => item.is_active).length;
  const inactiveCount = categories.length - activeCount;
  const revenueCount = categories.filter(
    (item) => item.category_type === "revenue"
  ).length;
  const expenseCount = categories.filter(
    (item) => item.category_type === "expense"
  ).length;

  if (!user) {
    return null;
  }

  return (
    <MainLayout
      user={user}
      onLogout={() => navigate("/", { replace: true })}
    >
      <div className="categories-page">

        {/* PAGE HEADER */}

        <div className="categories-page-header">
          <div>
            <span className="dashboard-eyebrow">
              FINANCIAL MANAGEMENT
            </span>
            <h1>Categories Management</h1>
            <p>
              Manage your organization's revenue and expense categories.
            </p>
          </div>

          <button
            type="button"
            className="categories-refresh-btn"
            onClick={fetchCategories}
            disabled={loading}
          >
            {loading ? "Refreshing..." : "↻ Refresh"}
          </button>
        </div>

        {/* ALERT MESSAGES */}

        {error && (
          <div className="categories-alert categories-alert-error">
            {error}
          </div>
        )}

        {success && (
          <div className="categories-alert categories-alert-success">
            {success}
          </div>
        )}

        {/* SUMMARY CARDS */}

        <div className="categories-summary-grid">
          <div className="categories-summary-card">
            <span>Total Categories</span>
            <h2>{categories.length}</h2>
            <small>All organization categories</small>
          </div>

          <div className="categories-summary-card">
            <span>Revenue Categories</span>
            <h2>{revenueCount}</h2>
            <small>Income classification</small>
          </div>

          <div className="categories-summary-card">
            <span>Expense Categories</span>
            <h2>{expenseCount}</h2>
            <small>Expense classification</small>
          </div>

          <div className="categories-summary-card">
            <span>Active Categories</span>
            <h2>{activeCount}</h2>
            <small>{inactiveCount} inactive categories</small>
          </div>
        </div>

        {/* ADD / EDIT FORM */}

        <section className="categories-panel">
          <div className="dashboard-section-heading">
            <div>
              <span className="dashboard-eyebrow">
                CATEGORY DETAILS
              </span>
              <h2>
                {editingId !== null ? "Edit Category" : "Add New Category"}
              </h2>
            </div>

            {editingId !== null && (
              <button
                type="button"
                className="categories-cancel-btn"
                onClick={resetForm}
              >
                Cancel Edit
              </button>
            )}
          </div>

          <form onSubmit={handleSubmit}>
            <div className="categories-form-grid">
              <div className="categories-form-group">
                <label htmlFor="categoryName">Category Name</label>
                <input
                  id="categoryName"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter category name"
                  maxLength={150}
                  required
                />
              </div>

              <div className="categories-form-group">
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

              <div className="categories-form-group categories-description-group">
                <label htmlFor="categoryDescription">Description</label>
                <textarea
                  id="categoryDescription"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Enter category description (optional)"
                  rows="3"
                />
              </div>
            </div>

            <div className="categories-form-actions">
              <button
                type="submit"
                className="categories-primary-btn"
                disabled={saving}
              >
                {saving
                  ? "Saving..."
                  : editingId !== null
                  ? "Update Category"
                  : "Add Category"}
              </button>
            </div>
          </form>
        </section>

        {/* CATEGORY LIST */}

        <section className="categories-panel">
          <div className="dashboard-section-heading">
            <div>
              <span className="dashboard-eyebrow">
                ORGANIZATION RECORDS
              </span>
              <h2>All Categories</h2>
            </div>

            <span className="categories-count">
              {filteredCategories.length} Records
            </span>
          </div>

          {/* SEARCH AND FILTERS */}

          <div className="categories-filter-grid">
            <div className="categories-form-group">
              <label htmlFor="searchCategories">Search Categories</label>
              <input
                id="searchCategories"
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search category name..."
              />
            </div>

            <div className="categories-form-group">
              <label htmlFor="filterCategoryType">Filter by Type</label>
              <select
                id="filterCategoryType"
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
              >
                <option value="all">All Types</option>
                <option value="revenue">Revenue</option>
                <option value="expense">Expense</option>
              </select>
            </div>

            <div className="categories-form-group">
              <label htmlFor="filterCategoryStatus">Filter by Status</label>
              <select
                id="filterCategoryStatus"
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
              >
                <option value="all">All Statuses</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>

          {/* TABLE */}

          {loading ? (
            <div className="categories-empty-state">
              Loading categories...
            </div>
          ) : filteredCategories.length === 0 ? (
            <div className="categories-empty-state">
              <h3>No categories found</h3>
              <p>Try changing your search or filter settings.</p>
            </div>
          ) : (
            <div className="categories-table-wrapper">
              <table className="categories-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Name</th>
                    <th>Type</th>
                    <th>Description</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredCategories.map((item) => (
                    <tr key={item.id}>
                      <td>{item.id}</td>
                      <td className="categories-name-cell">{item.name}</td>
                      <td>
                        <span
                          className={`category-type-badge ${item.category_type}`}
                        >
                          {item.category_type}
                        </span>
                      </td>
                      <td>{item.description || "-"}</td>
                      <td>
                        <span
                          className={`category-status-badge ${
                            item.is_active ? "active" : "inactive"
                          }`}
                        >
                          {item.is_active ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td>
                        <div className="categories-action-buttons">
                          <button
                            type="button"
                            className="categories-edit-btn"
                            onClick={() => handleEdit(item)}
                          >
                            Edit
                          </button>

                          <button
                            type="button"
                            className="categories-status-btn"
                            onClick={() => handleStatusChange(item)}
                          >
                            {item.is_active ? "Deactivate" : "Activate"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <footer className="dashboard-footer">
          Auron CFO Copilot · Categories Management
        </footer>
      </div>
    </MainLayout>
  );
}

export default Categories;
