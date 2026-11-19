
import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import MainLayout from "../../components/layout/MainLayout";
import { apiRequest } from "../auth/AuthService";

const EMPLOYEE_ROLES = [
  { id: 2, name: "CFO / Finance Head" },
  { id: 3, name: "Finance Manager" },
  { id: 4, name: "Accountant" },
  { id: 5, name: "Department Manager" },
  { id: 6, name: "Auditor / Viewer" },
];

function Employees() {
  const location = useLocation();
  const navigate = useNavigate();
  const user = location.state?.user;

  const organizationId =
    user?.organizations?.[0]?.organization_id || user?.organization_id;

  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [editRole, setEditRole] = useState("");
  const [editDepartment, setEditDepartment] = useState("");
  const [saving, setSaving] = useState(false);
  const [updatingStatusId, setUpdatingStatusId] = useState(null);

  // FETCH EMPLOYEES
  const fetchEmployees = useCallback(async () => {
    if (!organizationId) {
      setError("Organization ID not found. Please log in again.");
      setEmployees([]);
      return;
    }

    try {
      setLoading(true);
      setError("");

      const response = await apiRequest(
        `/accounts/organizations/${organizationId}/employees/`
      );

      const employeeData = Array.isArray(response)
        ? response
        : response?.employees || response?.results || [];

      setEmployees(employeeData);
    } catch (err) {
      setError(err.message || "Unable to load employees.");
      setEmployees([]);
    } finally {
      setLoading(false);
    }
  }, [organizationId]);

  // FETCH DEPARTMENTS
  const fetchDepartments = useCallback(async () => {
    try {
      const response = await apiRequest("/organizations/departments/");

      const departmentData = Array.isArray(response)
        ? response
        : response?.results ||
          response?.departments ||
          response?.data ||
          [];

      setDepartments(departmentData);
    } catch (err) {
      console.error("Department loading error:", err);
    }
  }, []);

  // LOAD PAGE
  useEffect(() => {
    if (!user) {
      navigate("/", { replace: true });
      return;
    }

    fetchEmployees();
    fetchDepartments();
  }, [user, fetchEmployees, fetchDepartments, navigate]);

  // LOGOUT
  const handleLogout = async () => {
    try {
      await apiRequest("/accounts/logout/", { method: "POST" });
    } catch (err) {
      console.error("Logout error:", err);
    } finally {
      navigate("/", { replace: true });
    }
  };

  // START EDITING
  const handleEdit = (employee) => {
    setMessage("");
    setError("");
    setEditingId(employee.membership_id);

    const currentRole = EMPLOYEE_ROLES.find(
      (role) =>
        role.name === employee.role ||
        role.name.toLowerCase() === String(employee.role).toLowerCase()
    );

    setEditRole(currentRole ? String(currentRole.id) : "");
    
    const currentDepartment = departments.find(
      (department) => department.name === employee.department
    );

    setEditDepartment(
      currentDepartment ? String(currentDepartment.id) : ""
    );
  };

  // CANCEL EDITING
  const handleCancelEdit = () => {
    setEditingId(null);
    setEditRole("");
    setEditDepartment("");
  };

  // SAVE EMPLOYEE DETAILS
  const handleSaveEmployee = async (membershipId) => {
    if (!editRole) {
      setError("Please select an employee role.");
      return;
    }

    try {
      setSaving(true);
      setError("");
      setMessage("");

      const response = await apiRequest(
        `/accounts/organizations/${organizationId}/employees/${membershipId}/`,
        {
          method: "PATCH",
          body: JSON.stringify({
            role_id: Number(editRole),
            department_id: editDepartment
              ? Number(editDepartment)
              : null,
          }),
        }
      );

      setMessage(response.message || "Employee updated successfully.");
      handleCancelEdit();
      await fetchEmployees();
    } catch (err) {
      setError(err.message || "Unable to update employee.");
    } finally {
      setSaving(false);
    }
  };

  // ACTIVATE OR SUSPEND EMPLOYEE
  const handleStatusChange = async (employee) => {
    const currentStatus = String(employee.status).toLowerCase();

    const newStatus =
      currentStatus === "active" ? "suspended" : "active";

    const confirmed = window.confirm(
      `Are you sure you want to ${newStatus === "active" ? "activate" : "suspend"} ${employee.full_name}?`
    );

    if (!confirmed) return;

    try {
      setUpdatingStatusId(employee.membership_id);
      setError("");
      setMessage("");

      const response = await apiRequest(
        `/accounts/organizations/${organizationId}/employees/${employee.membership_id}/status/`,
        {
          method: "PATCH",
          body: JSON.stringify({
            status: newStatus,
          }),
        }
      );

      setMessage(
        response.message || "Employee status updated successfully."
      );

      await fetchEmployees();
    } catch (err) {
      setError(err.message || "Unable to update employee status.");
    } finally {
      setUpdatingStatusId(null);
    }
  };

  // SEARCH EMPLOYEES
  const filteredEmployees = useMemo(() => {
    const searchValue = search.toLowerCase().trim();

    if (!searchValue) return employees;

    return employees.filter((employee) => {
      const name = employee.full_name || "";
      const email = employee.email || "";

      return (
        name.toLowerCase().includes(searchValue) ||
        email.toLowerCase().includes(searchValue) ||
        String(employee.role || "").toLowerCase().includes(searchValue) ||
        String(employee.department || "").toLowerCase().includes(searchValue)
      );
    });
  }, [employees, search]);

  const activeCount = employees.filter(
    (employee) => String(employee.status).toLowerCase() === "active"
  ).length;

  const suspendedCount = employees.length - activeCount;

  if (!user) return null;

  return (
    <MainLayout user={user} onLogout={handleLogout}>
      <div className="employees-page">

        <div className="employees-page-header">
          <div>
            <span className="dashboard-eyebrow">PEOPLE & ACCESS</span>
            <h1>Employee Management</h1>
            <p>Manage employee roles, departments and access status.</p>
          </div>

          <button
            className="employees-refresh-btn"
            type="button"
            onClick={fetchEmployees}
            disabled={loading}
          >
            {loading ? "Refreshing..." : "↻ Refresh Employees"}
          </button>
        </div>

        {/* SUMMARY CARDS */}
        <div className="employees-summary-grid">
          <div className="employees-summary-card">
            <span>Total Employees</span>
            <h2>{employees.length}</h2>
            <small>Organization employee records</small>
          </div>

          <div className="employees-summary-card">
            <span>Active Employees</span>
            <h2>{activeCount}</h2>
            <small>Currently active</small>
          </div>

          <div className="employees-summary-card">
            <span>Suspended Employees</span>
            <h2>{suspendedCount}</h2>
            <small>Currently suspended or inactive</small>
          </div>
        </div>

        {/* EMPLOYEE LIST */}
        <section className="employees-panel">
          <div className="dashboard-section-heading">
            <div>
              <span className="dashboard-eyebrow">ORGANIZATION MEMBERS</span>
              <h2>All Employees</h2>
            </div>

            <span className="employees-record-count">
              {filteredEmployees.length} Records
            </span>
          </div>

          <div className="employees-toolbar">
            <div className="employees-search-group">
              <label htmlFor="employee-search">Search Employees</label>
              <input
                id="employee-search"
                type="search"
                placeholder="Search by name, email, role or department..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
          </div>

          {error && (
            <div className="employees-alert" role="alert">
              {error}
            </div>
          )}

          {message && (
            <div className="employees-alert success" role="status">
              {message}
            </div>
          )}

          {loading && (
            <div className="employees-empty-state">
              Loading employees...
            </div>
          )}

          {!loading && !error && (
            <div className="employees-table-wrapper">
              <table className="employees-table">
                <thead>
                  <tr>
                    <th>Employee</th>
                    <th>Email Address</th>
                    <th>Role</th>
                    <th>Department</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredEmployees.length > 0 ? (
                    filteredEmployees.map((employee) => {
                      const isEditing =
                        editingId === employee.membership_id;

                      const isActive =
                        String(employee.status).toLowerCase() === "active";

                      return (
                        <tr key={employee.membership_id}>
                          <td>
                            <div className="employees-person">
                              <span className="employees-avatar">
                                {String(employee.full_name || "?")
                                  .charAt(0)
                                  .toUpperCase()}
                              </span>
                              <strong>{employee.full_name}</strong>
                            </div>
                          </td>

                          <td>{employee.email}</td>

                          <td>
                            {isEditing ? (
                              <select
                                value={editRole}
                                onChange={(e) => setEditRole(e.target.value)}
                              >
                                <option value="">Select Role</option>
                                {EMPLOYEE_ROLES.map((role) => (
                                  <option key={role.id} value={role.id}>
                                    {role.name}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              employee.role
                            )}
                          </td>

                          <td>
                            {isEditing ? (
                              <select
                                value={editDepartment}
                                onChange={(e) =>
                                  setEditDepartment(e.target.value)
                                }
                              >
                                <option value="">No Department</option>
                                {departments
                                  .filter((department) => department.is_active)
                                  .map((department) => (
                                    <option
                                      key={department.id}
                                      value={department.id}
                                    >
                                      {department.name}
                                    </option>
                                  ))}
                              </select>
                            ) : (
                              employee.department || "—"
                            )}
                          </td>

                          <td>
                            <span
                              className={`employees-status ${
                                isActive ? "active" : "inactive"
                              }`}
                            >
                              {employee.status}
                            </span>
                          </td>

                          <td>
                            <div className="employees-actions">
                              {isEditing ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleSaveEmployee(employee.membership_id)
                                    }
                                    disabled={saving}
                                  >
                                    {saving ? "Saving..." : "Save"}
                                  </button>

                                  <button
                                    type="button"
                                    onClick={handleCancelEdit}
                                    disabled={saving}
                                  >
                                    Cancel
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleEdit(employee)}
                                  >
                                    Edit
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => handleStatusChange(employee)}
                                    disabled={
                                      updatingStatusId === employee.membership_id
                                    }
                                  >
                                    {updatingStatusId === employee.membership_id
                                      ? "Updating..."
                                      : isActive
                                      ? "Suspend"
                                      : "Activate"}
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan="6" className="employees-no-records">
                        {search
                          ? "No employees match your search."
                          : "No employees are available yet. Invite an employee to get started."}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <footer className="dashboard-footer">
          Auron CFO Copilot · Employee Management
        </footer>
      </div>
    </MainLayout>
  );
}

export default Employees;
