
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import MainLayout from "../../components/layout/MainLayout";
import FinanceIcon from "../../components/icons/FinanceIcon";
import { apiRequest } from "../auth/AuthService";

const getInvitationErrorMessage = (error) => {
  const rawMessage = error?.message;

  if (!rawMessage) {
    return "Failed to send invitation.";
  }

  try {
    const payload = JSON.parse(rawMessage);
    const messages = [];
    const collectMessages = (value) => {
      if (typeof value === "string") {
        messages.push(value);
      } else if (Array.isArray(value)) {
        value.forEach(collectMessages);
      } else if (value && typeof value === "object") {
        Object.values(value).forEach(collectMessages);
      }
    };

    collectMessages(payload);
    return messages.join(" ") || rawMessage;
  } catch {
    return rawMessage;
  }
};

function InviteEmployees() {
  const location = useLocation();
  const navigate = useNavigate();
  const user = location.state?.user;

  const organizationId =
    user?.organizations?.[0]?.organization_id || user?.organization_id;

  // FORM STATES
  const [email, setEmail] = useState("");
  const [roleId, setRoleId] = useState("");
  const [departmentId, setDepartmentId] = useState("");

  // DEPARTMENT STATES
  const [departments, setDepartments] = useState([]);
  const [departmentLoading, setDepartmentLoading] = useState(false);

  // MESSAGE STATES
  const [loading, setLoading] = useState(false);
  const [notification, setNotification] = useState(null);

  // REDIRECT IF USER IS NOT LOGGED IN
  useEffect(() => {
    if (!user) {
      navigate("/", { replace: true });
    }
  }, [user, navigate]);

  useEffect(() => {
    if (!notification) return undefined;

    const timeout = window.setTimeout(() => setNotification(null), 6000);
    return () => window.clearTimeout(timeout);
  }, [notification]);

  // FETCH DEPARTMENTS
  useEffect(() => {
    if (!user) return;

    const fetchDepartments = async () => {
      try {
        setDepartmentLoading(true);

        const response = await apiRequest(
          "/organizations/departments/"
        );

        const departmentData = Array.isArray(response)
          ? response
          : response.results ||
            response.departments ||
            response.data ||
            [];

        setDepartments(departmentData);
      } catch (err) {
        console.error("Department loading error:", err);
      } finally {
        setDepartmentLoading(false);
      }
    };

    fetchDepartments();
  }, [user]);

  // SEND INVITATION
  const handleSubmit = async (e) => {
    e.preventDefault();

    setNotification(null);
    const employeeEmail = email.trim();

    if (!organizationId) {
      setNotification({
        type: "error",
        text: "Organization ID not found. Please login again.",
      });
      return;
    }

    if (!employeeEmail) {
      setNotification({
        type: "error",
        text: "Please enter employee email.",
      });
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(employeeEmail)) {
      setNotification({
        type: "error",
        text: "Please enter a valid employee email address.",
      });
      return;
    }

    if (!roleId) {
      setNotification({
        type: "error",
        text: "Please select an employee role.",
      });
      return;
    }

    try {
      setLoading(true);

      const response = await apiRequest(
  `/accounts/organizations/${organizationId}/invitations/`,
        {
          method: "POST",
          body: JSON.stringify({
            email: employeeEmail.toLowerCase(),
            role_id: Number(roleId),
            department_id: departmentId
              ? Number(departmentId)
              : null,
          }),
        }
      );

      setNotification({
        type: "success",
        text: response.message || "Employee invitation created successfully.",
      });

      setEmail("");
      setRoleId("");
      setDepartmentId("");
    } catch (err) {
      setNotification({
        type: "error",
        text: getInvitationErrorMessage(err),
      });
    } finally {
      setLoading(false);
    }
  };

  // LOGOUT
  const handleLogout = async () => {
    try {
      await apiRequest("/accounts/logout/", {
        method: "POST",
      });
    } catch (err) {
      console.error("Logout error:", err);
    }

    navigate("/", { replace: true });
  };

  if (!user) return null;

  const organizationName =
    user?.organizations?.[0]?.organization_name ||
    "Your Organization";

  return (
    <MainLayout user={user} onLogout={handleLogout}>
      <div className="invite-page">
        {notification && (
          <div
            className={`invite-toast ${notification.type}`}
            role={notification.type === "error" ? "alert" : "status"}
            aria-live={notification.type === "error" ? "assertive" : "polite"}
            aria-atomic="true"
          >
            <span className="invite-toast-icon" aria-hidden="true">
              {notification.type === "success" ? "✓" : "!"}
            </span>
            <div className="invite-toast-content">
              <strong>
                {notification.type === "success"
                  ? "Invitation sent"
                  : "Invitation failed"}
              </strong>
              <p>{notification.text}</p>
            </div>
            <button
              type="button"
              className="invite-toast-close"
              onClick={() => setNotification(null)}
              aria-label="Dismiss notification"
            >
              ×
            </button>
          </div>
        )}

        {/* PAGE HEADER */}

        <div className="invite-page-header">
          <div>
            <span className="dashboard-eyebrow">
              PEOPLE & ACCESS
            </span>
            <h1>Invite Employees</h1>
            <p>
              Add team members and assign their organization roles.
            </p>
          </div>
        </div>

        {/* PAGE CONTENT */}

        <div className="invite-content-grid">

          {/* INVITATION FORM */}

          <section className="invite-panel">
            <div className="invite-panel-heading">
              <div>
                <span className="dashboard-eyebrow">
                  TEAM MANAGEMENT
                </span>
                <h2>Send an Invitation</h2>
                <p>
                  Enter employee details to create an invitation.
                </p>
              </div>

              <div className="invite-heading-icon">
                <FinanceIcon name="add" />
              </div>
            </div>

            <form onSubmit={handleSubmit} className="invite-form" noValidate>

              {/* EMPLOYEE EMAIL */}

              <div className="invite-field">
                <label htmlFor="employeeEmail">
                  Employee Email <span>*</span>
                </label>

                <input
                  id="employeeEmail"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="employee@example.com"
                  required
                />

                <small>
                  Enter the email address of the employee you want to invite.
                </small>
              </div>

              {/* EMPLOYEE ROLE */}

              <div className="invite-field">
                <label htmlFor="employeeRole">
                  Employee Role <span>*</span>
                </label>

                <select
                  id="employeeRole"
                  value={roleId}
                  onChange={(e) => setRoleId(e.target.value)}
                  required
                >
                  <option value="">Select Employee Role</option>
                  <option value="2">CFO / Finance Head</option>
                  <option value="3">Finance Manager</option>
                  <option value="4">Accountant</option>
                  <option value="5">Department Manager</option>
                  <option value="6">Auditor / Viewer</option>
                </select>

                <small>
                  The selected role determines the employee's access level.
                </small>
              </div>

              {/* DEPARTMENT */}

              <div className="invite-field">
                <label htmlFor="employeeDepartment">
                  Department <span className="optional-label">(Optional)</span>
                </label>

                <select
                  id="employeeDepartment"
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

              {/* SUBMIT */}

              <div className="invite-form-actions">
                <button
                  type="submit"
                  disabled={loading}
                  className="invite-submit-btn"
                >
                  {loading ? "Sending Invitation..." : "Send Invitation"}
                </button>
              </div>
            </form>
          </section>

          {/* INFORMATION PANEL */}

          <aside className="invite-information-panel">
            <div className="invite-info-icon">
              <FinanceIcon name="info" />
            </div>

            <h2>Invitation Details</h2>
            <p>
              Invite employees to collaborate in your organization's
              financial workspace.
            </p>

            <div className="invite-info-item">
              <span className="invite-info-number">01</span>
              <div>
                <h3>Enter Employee Details</h3>
                <p>Provide the employee's email address.</p>
              </div>
            </div>

            <div className="invite-info-item">
              <span className="invite-info-number">02</span>
              <div>
                <h3>Assign a Role</h3>
                <p>Select the appropriate organization role.</p>
              </div>
            </div>

            <div className="invite-info-item">
              <span className="invite-info-number">03</span>
              <div>
                <h3>Select a Department</h3>
                <p>Optionally assign the employee to a department.</p>
              </div>
            </div>

            <div className="invite-organization-info">
              <span>ORGANIZATION</span>
              <strong>{organizationName}</strong>
            </div>
          </aside>
        </div>

        <footer className="dashboard-footer">
          Auron CFO Copilot · Employee Invitations
        </footer>
      </div>
    </MainLayout>
  );
}

export default InviteEmployees;
