
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import MainLayout from "../../components/layout/MainLayout";
import { apiRequest } from "../auth/AuthService";

function Departments() {
  const location = useLocation();
  const navigate = useNavigate();

  const user = location.state?.user;
  const organizationId = user?.organizations?.[0]?.organization_id;

  const [departments, setDepartments] = useState([]);

  const [editingId, setEditingId] = useState(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  const [searchTerm, setSearchTerm] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const getList = (data) => {
    return Array.isArray(data) ? data : data?.results || [];
  };

  // FETCH DEPARTMENTS

  const fetchDepartments = async () => {
    if (!organizationId) {
      setError("Organization information is not available.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const data = await apiRequest("/organizations/departments/");
      const departmentList = getList(data);

      const organizationDepartments = departmentList.filter((item) => {
        const itemOrganizationId =
          typeof item.organization === "object"
            ? item.organization?.id
            : item.organization;

        return String(itemOrganizationId) === String(organizationId);
      });

      setDepartments(organizationDepartments);
    } catch (err) {
      setError(err.message || "Failed to load departments.");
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

    fetchDepartments();
  }, [user, organizationId, navigate]);

  // RESET FORM

  const resetForm = () => {
    setEditingId(null);
    setName("");
    setDescription("");
  };

  // EDIT DEPARTMENT

  const handleEdit = (item) => {
    setEditingId(item.id);
    setName(item.name || "");
    setDescription(item.description || "");

    setError("");
    setSuccess("");

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  // CREATE / UPDATE DEPARTMENT

  const handleSubmit = async (e) => {
    e.preventDefault();

    setError("");
    setSuccess("");

    if (!name.trim()) {
      setError("Please enter department name.");
      return;
    }

    if (!organizationId) {
      setError("Organization information is not available.");
      return;
    }

    const payload = {
      organization: organizationId,
      name: name.trim(),
      description: description.trim(),
    };

    setSaving(true);

    try {
      if (editingId !== null) {
        delete payload.organization;

        await apiRequest(`/organizations/departments/${editingId}/`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });

        setSuccess("Department updated successfully.");
      } else {
        await apiRequest("/organizations/departments/", {
          method: "POST",
          body: JSON.stringify(payload),
        });

        setSuccess("Department created successfully.");
      }

      resetForm();
      await fetchDepartments();
    } catch (err) {
      setError(err.message || "Failed to save department.");
    } finally {
      setSaving(false);
    }
  };

  // ACTIVATE / DEACTIVATE

  const handleStatusChange = async (item) => {
    setError("");
    setSuccess("");

    try {
      await apiRequest(`/organizations/departments/${item.id}/`, {
        method: "PATCH",
        body: JSON.stringify({
          is_active: !item.is_active,
        }),
      });

      setSuccess(
        item.is_active
          ? "Department deactivated successfully."
          : "Department activated successfully."
      );

      await fetchDepartments();
    } catch (err) {
      setError(err.message || "Failed to update department.");
    }
  };

  // SEARCH AND FILTER

  const filteredDepartments = departments.filter((item) => {
    const matchesSearch =
      item.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.description?.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatus =
      filterStatus === "all" ||
      (filterStatus === "active" && item.is_active) ||
      (filterStatus === "inactive" && !item.is_active);

    return matchesSearch && matchesStatus;
  });

  const activeCount = departments.filter((item) => item.is_active).length;
  const inactiveCount = departments.length - activeCount;

  if (!user) {
    return null;
  }

  return (
    <MainLayout
      user={user}
      onLogout={() => navigate("/", { replace: true })}
    >
      <div className="departments-page">

        {/* PAGE HEADER */}

        <div className="departments-page-header">
          <div>
            <span className="dashboard-eyebrow">
              ORGANIZATION MANAGEMENT
            </span>

            <h1>Department Management</h1>

            <p>
              Manage departments within your organization.
            </p>
          </div>

          <button
            type="button"
            className="departments-refresh-btn"
            onClick={fetchDepartments}
            disabled={loading}
          >
            {loading ? "Refreshing..." : "↻ Refresh"}
          </button>
        </div>

        {/* ALERT MESSAGES */}

        {error && (
          <div className="departments-alert departments-alert-error">
            {error}
          </div>
        )}

        {success && (
          <div className="departments-alert departments-alert-success">
            {success}
          </div>
        )}

        {/* SUMMARY CARDS */}

        <div className="departments-summary-grid">
          <div className="departments-summary-card">
            <span>Total Departments</span>
            <h2>{departments.length}</h2>
            <small>All organization departments</small>
          </div>

          <div className="departments-summary-card">
            <span>Active Departments</span>
            <h2>{activeCount}</h2>
            <small>Currently active</small>
          </div>

          <div className="departments-summary-card">
            <span>Inactive Departments</span>
            <h2>{inactiveCount}</h2>
            <small>Currently inactive</small>
          </div>
        </div>

        {/* DEPARTMENT FORM */}

        <section className="departments-panel">
          <div className="dashboard-section-heading">
            <div>
              <span className="dashboard-eyebrow">
                DEPARTMENT DETAILS
              </span>

              <h2>
                {editingId !== null
                  ? "Edit Department"
                  : "Add New Department"}
              </h2>
            </div>

            {editingId !== null && (
              <button
                type="button"
                className="departments-cancel-btn"
                onClick={resetForm}
              >
                Cancel Edit
              </button>
            )}
          </div>

          <form onSubmit={handleSubmit}>
            <div className="departments-form-grid">
              <div className="departments-form-group">
                <label htmlFor="departmentName">
                  Department Name
                </label>

                <input
                  id="departmentName"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter department name"
                  maxLength={255}
                  required
                />
              </div>

              <div className="departments-form-group departments-description-group">
                <label htmlFor="departmentDescription">
                  Description
                </label>

                <textarea
                  id="departmentDescription"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Enter department description"
                  rows="3"
                />
              </div>
            </div>

            <div className="departments-form-actions">
              <button
                type="submit"
                className="departments-primary-btn"
                disabled={saving}
              >
                {saving
                  ? "Saving..."
                  : editingId !== null
                  ? "Update Department"
                  : "Create Department"}
              </button>
            </div>
          </form>
        </section>

        {/* DEPARTMENT LIST */}

        <section className="departments-panel">
          <div className="dashboard-section-heading">
            <div>
              <span className="dashboard-eyebrow">
                ORGANIZATION RECORDS
              </span>

              <h2>All Departments</h2>
            </div>

            <span className="departments-count">
              {filteredDepartments.length} Records
            </span>
          </div>

          {/* SEARCH AND FILTER */}

          <div className="departments-filter-grid">
            <div className="departments-form-group">
              <label htmlFor="searchDepartments">
                Search Departments
              </label>

              <input
                id="searchDepartments"
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search department name or description..."
              />
            </div>

            <div className="departments-form-group">
              <label htmlFor="departmentStatus">
                Filter by Status
              </label>

              <select
                id="departmentStatus"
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
            <div className="departments-empty-state">
              Loading departments...
            </div>
          ) : filteredDepartments.length === 0 ? (
            <div className="departments-empty-state">
              <h3>No departments found</h3>
              <p>Try changing your search or filter settings.</p>
            </div>
          ) : (
            <div className="departments-table-wrapper">
              <table className="departments-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Department Name</th>
                    <th>Description</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredDepartments.map((item) => (
                    <tr key={item.id}>
                      <td>{item.id}</td>

                      <td className="departments-name-cell">
                        {item.name}
                      </td>

                      <td>{item.description || "-"}</td>

                      <td>
                        <span
                          className={`department-status-badge ${
                            item.is_active ? "active" : "inactive"
                          }`}
                        >
                          {item.is_active ? "Active" : "Inactive"}
                        </span>
                      </td>

                      <td>
                        <div className="departments-action-buttons">
                          <button
                            type="button"
                            className="departments-edit-btn"
                            onClick={() => handleEdit(item)}
                          >
                            Edit
                          </button>

                          <button
                            type="button"
                            className="departments-status-btn"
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
          Auron CFO Copilot · Department Management
        </footer>
      </div>
    </MainLayout>
  );
}

export default Departments;
