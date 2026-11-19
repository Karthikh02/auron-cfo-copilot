import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import MainLayout from "../../components/layout/MainLayout";
import { apiRequest } from "../auth/AuthService";

function Employees() {
  const location = useLocation();
  const navigate = useNavigate();
  const user = location.state?.user;

  // The login response keeps the organization ID inside organizations[0].
  // Keep the root-level fallback for compatibility with existing navigation data.
  const organizationId =
    user?.organizations?.[0]?.organization_id || user?.organization_id;

  const [employees, setEmployees] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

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
        : response.employees || response.results || [];

      setEmployees(employeeData);
    } catch (err) {
      setError(err.message || "Unable to load employees.");
      setEmployees([]);
    } finally {
      setLoading(false);
    }
  }, [organizationId]);

  useEffect(() => {
    if (!user) {
      navigate("/", { replace: true });
      return;
    }

    // Fetching data updates loading/error state as part of the request lifecycle.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchEmployees();
  }, [user, fetchEmployees, navigate]);

  const handleLogout = async () => {
    try {
      await apiRequest("/accounts/logout/", { method: "POST" });
    } catch (err) {
      console.error("Logout error:", err);
    } finally {
      navigate("/", { replace: true });
    }
  };

  const filteredEmployees = useMemo(() => {
    const searchValue = search.toLowerCase().trim();
    if (!searchValue) return employees;

    return employees.filter((employee) => {
      const name =
        employee.full_name ||
        employee.name ||
        employee.user?.full_name ||
        "";
      const email = employee.email || employee.user?.email || "";

      return (
        String(name).toLowerCase().includes(searchValue) ||
        String(email).toLowerCase().includes(searchValue)
      );
    });
  }, [employees, search]);

  const getStatus = (employee) =>
    employee.status || (employee.is_active ? "Active" : "Inactive");

  if (!user) return null;

  return (
    <MainLayout user={user} onLogout={handleLogout}>
      <div className="page-heading">
        <div>
          <span className="page-kicker">PEOPLE & ACCESS</span>
          <h1>Employee Management</h1>
          <p>View the employees who have access to your organization.</p>
        </div>
        <button
          className="button button-secondary"
          type="button"
          onClick={fetchEmployees}
          disabled={loading}
        >
          {loading ? "Refreshing..." : "Refresh employees"}
        </button>
      </div>

      <section className="content-card">
        <div className="toolbar-row">
          <div className="search-field">
            <label htmlFor="employee-search">Search employees</label>
            <input
              id="employee-search"
              type="search"
              placeholder="Search by name or email"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <div className="record-count">
            <strong>{employees.length}</strong>
            <span>Total employees</span>
          </div>
        </div>

        {loading && <div className="state-message">Loading employees...</div>}
        {error && <div className="alert alert-error" role="alert">{error}</div>}

        {!loading && !error && (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Email address</th>
                  <th>Role</th>
                  <th>Department</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredEmployees.length > 0 ? (
                  filteredEmployees.map((employee, index) => {
                    const name =
                      employee.full_name ||
                      employee.name ||
                      employee.user?.full_name ||
                      "Not available";
                    const email =
                      employee.email || employee.user?.email || "Not available";
                    const role =
                      employee.role_name ||
                      employee.role?.name ||
                      employee.role ||
                      "Not assigned";
                    const department =
                      employee.department_name ||
                      employee.department?.name ||
                      employee.department ||
                      "—";
                    const status = getStatus(employee);
                    const isActive = String(status).toLowerCase() === "active";

                    return (
                      <tr key={employee.membership_id || employee.id || index}>
                        <td>
                          <div className="table-person">
                            <span className="person-avatar">
                              {String(name).charAt(0).toUpperCase()}
                            </span>
                            <strong>{name}</strong>
                          </div>
                        </td>
                        <td>{email}</td>
                        <td>{typeof role === "object" ? "Not assigned" : role}</td>
                        <td>
                          {typeof department === "object" ? "—" : department}
                        </td>
                        <td>
                          <span className={`status-pill ${isActive ? "status-active" : "status-inactive"}`}>
                            {status}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan="5" className="empty-state">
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
    </MainLayout>
  );
}

export default Employees;
