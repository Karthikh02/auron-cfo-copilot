import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import MainLayout from "../../components/layout/MainLayout";
import { apiRequest } from "../auth/AuthService";

function InviteEmployees() {
  const location = useLocation();
  const navigate = useNavigate();

  const user = location.state?.user;

  // Get organization ID
  const organizationId =
    user?.organizations?.[0]?.organization_id || user?.organization_id;

  // Form states
  const [email, setEmail] = useState("");
  const [roleId, setRoleId] = useState("");
  const [departmentId, setDepartmentId] = useState("");

  // Department states
  const [departments, setDepartments] = useState([]);
  const [departmentLoading, setDepartmentLoading] = useState(false);

  // Message states
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // Fetch departments from backend
  useEffect(() => {
    const fetchDepartments = async () => {
      try {
        setDepartmentLoading(true);

        const response = await apiRequest(
          "/organizations/departments/"
        );

        // Handle different API response formats
        const departmentData = Array.isArray(response)
          ? response
          : response.results || response.departments || response.data || [];

        setDepartments(departmentData);

      } catch (err) {
        console.error("Department loading error:", err);
      } finally {
        setDepartmentLoading(false);
      }
    };

    fetchDepartments();
  }, []);

  // Send employee invitation
  const handleSubmit = async (e) => {
    e.preventDefault();

    setMessage("");
    setError("");

    if (!organizationId) {
      setError("Organization ID not found. Please login again.");
      return;
    }

    if (!email.trim()) {
      setError("Please enter employee email.");
      return;
    }

    if (!roleId) {
      setError("Please select an employee role.");
      return;
    }

    try {
      setLoading(true);

      const response = await apiRequest(
        `/accounts/organizations/${organizationId}/invite/`,
        {
          method: "POST",
          body: JSON.stringify({
            email: email.trim().toLowerCase(),
            role_id: Number(roleId),
            department_id: departmentId
              ? Number(departmentId)
              : null,
          }),
        }
      );

      setMessage(
        response.message || "Employee invitation created successfully."
      );

      // Clear form
      setEmail("");
      setRoleId("");
      setDepartmentId("");

    } catch (err) {
      setError(err.message || "Failed to send invitation.");
    } finally {
      setLoading(false);
    }
  };

  // Logout
  const handleLogout = async () => {
    try {
      await apiRequest("/accounts/logout/", {
        method: "POST",
      });
    } catch (err) {
      console.error("Logout error:", err);
    }

    navigate("/");
  };

  return (
    <MainLayout user={user} onLogout={handleLogout}>
      <div className="page-heading">
        <div>
          <span className="page-kicker">PEOPLE & ACCESS</span>
          <h1>Invite Employees</h1>
          <p>Send an invitation to add a team member to your organization.</p>
        </div>
      </div>

      <section className="content-card invite-card">
        <form onSubmit={handleSubmit} className="invite-form">
          {/* Employee Email */}
          <div>
            <label>Employee Email</label>

            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="employee@example.com"
              required
            />
          </div>

          {/* Employee Role */}
          <div>
            <label>Employee Role</label>

            <select
              value={roleId}
              onChange={(e) => setRoleId(e.target.value)}
              required
            >
              <option value="">Select Role</option>
              <option value="2">CFO / Finance Head</option>
              <option value="3">Finance Manager</option>
              <option value="4">Accountant</option>
              <option value="5">Department Manager</option>
              <option value="6">Auditor / Viewer</option>
            </select>
          </div>

          {/* Department Dropdown */}
          <div>
            <label>Department (Optional)</label>

            <select
              value={departmentId}
              onChange={(e) => setDepartmentId(e.target.value)}
            >
              <option value="">No Department</option>

              {departmentLoading && (
                <option disabled>
                  Loading departments...
                </option>
              )}

              {!departmentLoading &&
                departments.map((department) => (
                  <option
                    key={department.id}
                    value={department.id}
                  >
                    {department.name}
                  </option>
                ))}
            </select>

            {!departmentLoading && departments.length === 0 && (
              <small>
                No departments available. You can invite without a department.
              </small>
            )}
          </div>

          {/* Success Message */}
          {message && (
            <p className="alert alert-success">
              {message}
            </p>
          )}

          {/* Error Message */}
          {error && (
            <p className="alert alert-error">
              {error}
            </p>
          )}

          {/* Submit Button */}
          <button
            type="submit"
            disabled={loading}
            className="button"
          >
            {loading ? "Sending..." : "Send Invitation"}
          </button>
        </form>
      </section>
    </MainLayout>
  );
}

export default InviteEmployees;