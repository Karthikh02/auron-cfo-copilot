
import React, { useEffect, useState } from "react";
import "./SuperAdminDashboard.css";

const API_URL = "http://localhost:8000/api";

function SuperAdminDashboard() {
  const [organizations, setOrganizations] = useState([]);
  const [loading, setLoading] = useState(false);

  // Fetch organizations
  const fetchOrganizations = async () => {
    try {
      setLoading(true);

      const response = await fetch(
        `${API_URL}/organizations/pending/`,
        {
          credentials: "include",
        }
      );

      if (!response.ok) {
        throw new Error("Failed to fetch organizations");
      }

      const data = await response.json();

      setOrganizations(Array.isArray(data) ? data : data.results || []);
    } catch (error) {
      console.error(error);
      alert("Unable to load organizations");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrganizations();
  }, []);

  // Approve or reject organization
  const updateOrganizationStatus = async (id, status) => {
    const confirmAction = window.confirm(
      `Are you sure you want to ${status} this organization?`
    );

    if (!confirmAction) return;

    try {
      const response = await fetch(
        `${API_URL}/organizations/${id}/approval/`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "include",
          body: JSON.stringify({
            approval_status: status,
          }),
        }
      );

      if (!response.ok) {
        throw new Error("Status update failed");
      }

      alert(`Organization ${status} successfully`);
      fetchOrganizations();
    } catch (error) {
      console.error(error);
      alert("Unable to update organization status");
    }
  };

  return (
    <div className="super-admin-layout">

      {/* Sidebar */}
      <aside className="admin-sidebar">
        <h2>Auron CFO</h2>

        <div className="sidebar-menu">
          <p className="active">Organizations</p>
        </div>

        <div className="sidebar-bottom">
          <p>Super Admin</p>
        </div>
      </aside>

      {/* Main Content */}
      <main className="admin-main">

        <header className="admin-header">
          <div>
            <h2>Organization Management</h2>
            <p>Manage organization registration requests</p>
          </div>

          <button onClick={fetchOrganizations}>
            Refresh
          </button>
        </header>

        <section className="organization-card">
          <h3>Registered Organizations</h3>

          {loading ? (
            <p>Loading organizations...</p>
          ) : (
            <div className="table-responsive">
              <table className="organization-table">
                <thead>
                  <tr>
                    <th>Organization Name</th>
                    <th>Email</th>
                    <th>Registered Date</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>

                <tbody>
                  {organizations.length > 0 ? (
                    organizations.map((org) => (
                      <tr key={org.id}>
                        <td>{org.name}</td>
                        <td>{org.email || org.contact_email || "-"}</td>
                        <td>
                          {org.created_at
                            ? new Date(org.created_at).toLocaleDateString()
                            : "-"}
                        </td>

                        <td>
                          <span
                            className={`status-badge ${org.approval_status}`}
                          >
                            {org.approval_status}
                          </span>
                        </td>

                        <td>
                          {org.approval_status === "pending" ? (
                            <div className="action-buttons">
                              <button
                                className="approve-btn"
                                onClick={() =>
                                  updateOrganizationStatus(
                                    org.id,
                                    "approved"
                                  )
                                }
                              >
                                Approve
                              </button>

                              <button
                                className="reject-btn"
                                onClick={() =>
                                  updateOrganizationStatus(
                                    org.id,
                                    "rejected"
                                  )
                                }
                              >
                                Reject
                              </button>
                            </div>
                          ) : (
                            <span className="no-action">No action</span>
                          )}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="5" className="empty-message">
                        No organizations found
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </section>

      </main>
    </div>
  );
}

export default SuperAdminDashboard;
