
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import MainLayout from "../../components/layout/MainLayout";
import { apiRequest } from "../auth/AuthService";

function Departments() {
  const location = useLocation();
  const navigate = useNavigate();

  const user = location.state?.user;
  const organizationId =
    user?.organizations?.[0]?.organization_id;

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
    return Array.isArray(data) ? data : data.results || [];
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
      const data = await apiRequest(
        "/organizations/departments/"
      );

      const departmentList = getList(data);

      const organizationDepartments = departmentList.filter(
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

      setDepartments(organizationDepartments);
    } catch (err) {
      setError(err.message || "Failed to load departments.");
    } finally {
      setLoading(false);
    }
  };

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

        await apiRequest(
          `/organizations/departments/${editingId}/`,
          {
            method: "PATCH",
            body: JSON.stringify(payload),
          }
        );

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

  // ACTIVATE / DEACTIVATE DEPARTMENT
  const handleStatusChange = async (item) => {
    setError("");
    setSuccess("");

    try {
      await apiRequest(
        `/organizations/departments/${item.id}/`,
        {
          method: "PATCH",
          body: JSON.stringify({
            is_active: !item.is_active,
          }),
        }
      );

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
      item.name?.toLowerCase().includes(
        searchTerm.toLowerCase()
      ) ||
      item.description?.toLowerCase().includes(
        searchTerm.toLowerCase()
      );

    const matchesStatus =
      filterStatus === "all" ||
      (filterStatus === "active" && item.is_active) ||
      (filterStatus === "inactive" && !item.is_active);

    return matchesSearch && matchesStatus;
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
        <h1>Department Management</h1>

        <p>
          Manage departments within your organization.
        </p>

        <button
          type="button"
          onClick={fetchDepartments}
          disabled={loading}
        >
          {loading ? "Refreshing..." : "Refresh Departments"}
        </button>

        <hr />

        {error && (
          <p style={{ color: "red" }}>{error}</p>
        )}

        {success && (
          <p style={{ color: "green" }}>{success}</p>
        )}

        {/* DEPARTMENT FORM */}

        <h2>
          {editingId !== null
            ? "Edit Department"
            : "Add New Department"}
        </h2>

        <form onSubmit={handleSubmit}>
          <div>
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

          <div>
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

          <br />

          <button type="submit" disabled={saving}>
            {saving
              ? "Saving..."
              : editingId !== null
              ? "Update Department"
              : "Create Department"}
          </button>

          {editingId !== null && (
            <button type="button" onClick={resetForm}>
              Cancel Edit
            </button>
          )}
        </form>

        <hr />

        {/* DEPARTMENT LIST */}

        <h2>All Departments</h2>

        <div>
          <label htmlFor="searchDepartments">
            Search Departments
          </label>

          <input
            id="searchDepartments"
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search department name or description"
          />
        </div>

        <div>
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

        {loading ? (
          <p>Loading departments...</p>
        ) : filteredDepartments.length === 0 ? (
          <p>No departments found.</p>
        ) : (
          <table>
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
                  <td>{item.name}</td>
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
          Total Departments: {filteredDepartments.length}
        </p>
      </div>
    </MainLayout>
  );
}

export default Departments;
