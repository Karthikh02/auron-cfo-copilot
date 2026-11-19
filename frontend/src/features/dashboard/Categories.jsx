
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import MainLayout from "../../components/layout/MainLayout";
import { apiRequest } from "../auth/AuthService";

function Categories() {
  const location = useLocation();
  const navigate = useNavigate();

  const user = location.state?.user;

  // Get the logged-in user's organization
  const organizationId =
    user?.organizations?.[0]?.organization_id;

  // Data states
  const [categories, setCategories] = useState([]);

  // Form states
  const [editingId, setEditingId] = useState(null);
  const [name, setName] = useState("");
  const [categoryType, setCategoryType] = useState("revenue");
  const [description, setDescription] = useState("");

  // Search and filter states
  const [searchTerm, setSearchTerm] = useState("");
  const [filterType, setFilterType] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");

  // Other states
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Convert API response into an array
  const getList = (data) => {
    return Array.isArray(data) ? data : data.results || [];
  };

  // =====================================
  // FETCH CATEGORIES
  // =====================================

  const fetchCategories = async () => {
    setLoading(true);
    setError("");

    try {
      const data = await apiRequest(
        "/organizations/categories/"
      );

      const categoryList = getList(data);

      // Show categories belonging to the selected organization
      const organizationCategories = categoryList.filter(
        (item) => {
          const itemOrganizationId =
            typeof item.organization === "object"
              ? item.organization?.id
              : item.organization;

          return (
            String(itemOrganizationId) ===
            String(organizationId)
          );
        }
      );

      setCategories(organizationCategories);
    } catch (err) {
      setError(err.message || "Failed to load categories.");
    } finally {
      setLoading(false);
    }
  };

  // =====================================
  // LOAD PAGE
  // =====================================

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

  // =====================================
  // RESET FORM
  // =====================================

  const resetForm = () => {
    setEditingId(null);
    setName("");
    setCategoryType("revenue");
    setDescription("");
  };

  // =====================================
  // EDIT CATEGORY
  // =====================================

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

  // =====================================
  // ADD / UPDATE CATEGORY
  // =====================================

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

    // Organization is required when creating a category
    if (editingId === null) {
      payload.organization = organizationId;
    }

    setSaving(true);

    try {
      if (editingId !== null) {
        await apiRequest(
          `/organizations/categories/${editingId}/`,
          {
            method: "PATCH",
            body: JSON.stringify(payload),
          }
        );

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

  // =====================================
  // ACTIVATE / DEACTIVATE CATEGORY
  // =====================================

  const handleStatusChange = async (item) => {
    setError("");
    setSuccess("");

    const updatedStatus = !item.is_active;

    try {
      await apiRequest(
        `/organizations/categories/${item.id}/`,
        {
          method: "PATCH",
          body: JSON.stringify({
            is_active: updatedStatus,
          }),
        }
      );

      setSuccess(
        updatedStatus
          ? "Category activated successfully."
          : "Category deactivated successfully."
      );

      await fetchCategories();
    } catch (err) {
      setError(
        err.message || "Failed to update category status."
      );
    }
  };

  // =====================================
  // FILTER CATEGORIES
  // =====================================

  const filteredCategories = categories.filter((item) => {
    const matchesSearch = item.name
      ?.toLowerCase()
      .includes(searchTerm.toLowerCase());

    const matchesType =
      filterType === "all" ||
      item.category_type === filterType;

    const matchesStatus =
      filterStatus === "all" ||
      (filterStatus === "active" && item.is_active) ||
      (filterStatus === "inactive" && !item.is_active);

    return matchesSearch && matchesType && matchesStatus;
  });

  if (!user) {
    return null;
  }

  return (
    <MainLayout
      user={user}
      onLogout={() => navigate("/", { replace: true })}
    >
      <div>
        <h1>Categories Management</h1>

        <p>
          Manage your organization's revenue and expense categories.
        </p>

        <button
          type="button"
          onClick={fetchCategories}
          disabled={loading}
        >
          {loading ? "Refreshing..." : "Refresh Categories"}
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

        {/* ADD / EDIT CATEGORY FORM */}

        <h2>
          {editingId !== null
            ? "Edit Category"
            : "Add New Category"}
        </h2>

        <form onSubmit={handleSubmit}>
          <div>
            <label htmlFor="categoryName">
              Category Name
            </label>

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

          <div>
            <label htmlFor="categoryType">
              Category Type
            </label>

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

          <div>
            <label htmlFor="categoryDescription">
              Description
            </label>

            <textarea
              id="categoryDescription"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Enter category description (optional)"
              rows="3"
            />
          </div>

          <br />

          <button type="submit" disabled={saving}>
            {saving
              ? "Saving..."
              : editingId !== null
              ? "Update Category"
              : "Add Category"}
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

        <hr />

        {/* CATEGORY LIST */}

        <h2>All Categories</h2>

        <div>
          <label htmlFor="searchCategories">
            Search Categories
          </label>

          <input
            id="searchCategories"
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search category name"
          />
        </div>

        <div>
          <label htmlFor="filterCategoryType">
            Filter by Type
          </label>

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

        <div>
          <label htmlFor="filterCategoryStatus">
            Filter by Status
          </label>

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

        {loading ? (
          <p>Loading categories...</p>
        ) : filteredCategories.length === 0 ? (
          <p>No categories found.</p>
        ) : (
          <table>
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
                  <td>{item.name}</td>
                  <td>{item.category_type}</td>
                  <td>{item.description || "-"}</td>
                  <td>
                    {item.is_active ? "Active" : "Inactive"}
                  </td>

                  <td>
                    <button
                      type="button"
                      onClick={() => handleEdit(item)}
                    >
                      Edit
                    </button>

                    <button
                      type="button"
                      onClick={() => handleStatusChange(item)}
                    >
                      {item.is_active
                        ? "Deactivate"
                        : "Activate"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <hr />

        <p>
          Total Categories: {filteredCategories.length}
        </p>
      </div>
    </MainLayout>
  );
}

export default Categories;
