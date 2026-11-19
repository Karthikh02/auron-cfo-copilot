
import { useLocation, useNavigate } from "react-router-dom";
import { useEffect } from "react";
import MainLayout from "../../components/layout/MainLayout";

function OrganizationProfile() {
  const location = useLocation();
  const navigate = useNavigate();

  const user = location.state?.user;

  useEffect(() => {
    if (!user) {
      navigate("/", { replace: true });
    }
  }, [user, navigate]);

  if (!user) return null;

  const organization = user.organizations?.[0];

  return (
    <MainLayout
      user={user}
      onLogout={() => navigate("/", { replace: true })}
    >
      <div className="organization-profile-page">

        {/* PAGE HEADER */}

        <div className="organization-profile-header">
          <div>
            <span className="dashboard-eyebrow">
              ORGANIZATION MANAGEMENT
            </span>
            <h1>Organization Profile</h1>
            <p>
              View your company's information and account details.
            </p>
          </div>

          <div className="organization-profile-badge">
            <span>Organization Account</span>
          </div>
        </div>

        {/* ORGANIZATION OVERVIEW */}

        <section className="organization-profile-overview">
          <div className="organization-profile-avatar">
            {(organization?.organization_name || "O")
              .charAt(0)
              .toUpperCase()}
          </div>

          <div className="organization-profile-overview-info">
            <span>COMPANY PROFILE</span>
            <h2>
              {organization?.organization_name || "Organization"}
            </h2>
            <p>
              Organization ID:{" "}
              {organization?.organization_id || "Not available"}
            </p>
          </div>
        </section>

        {/* PROFILE INFORMATION */}

        <div className="organization-profile-grid">

          {/* COMPANY INFORMATION */}

          <section className="organization-profile-card">
            <div className="organization-profile-card-heading">
              <div className="organization-profile-icon">
                C
              </div>
              <div>
                <h2>Company Information</h2>
                <p>Registered organization details</p>
              </div>
            </div>

            <div className="organization-profile-details">
              <div className="organization-profile-detail">
                <span>Company Name</span>
                <strong>
                  {organization?.organization_name || "Not available"}
                </strong>
              </div>

              <div className="organization-profile-detail">
                <span>Organization ID</span>
                <strong>
                  {organization?.organization_id || "Not available"}
                </strong>
              </div>
            </div>
          </section>

          {/* OWNER INFORMATION */}

          <section className="organization-profile-card">
            <div className="organization-profile-card-heading">
              <div className="organization-profile-icon owner">
                U
              </div>
              <div>
                <h2>Owner Information</h2>
                <p>Account owner details</p>
              </div>
            </div>

            <div className="organization-profile-details">
              <div className="organization-profile-detail">
                <span>Owner Name</span>
                <strong>
                  {user.full_name || "Not available"}
                </strong>
              </div>

              <div className="organization-profile-detail">
                <span>Owner Email</span>
                <strong>
                  {user.email || "Not available"}
                </strong>
              </div>

              <div className="organization-profile-detail">
                <span>Account Role</span>
                <strong>
                  {organization?.role || "Not available"}
                </strong>
              </div>
            </div>
          </section>
        </div>

        {/* ACCOUNT SUMMARY */}

        <section className="organization-profile-summary">
          <div>
            <span>ACCOUNT TYPE</span>
            <strong>Organization Account</strong>
          </div>

          <div>
            <span>USER ROLE</span>
            <strong>{organization?.role || "Not available"}</strong>
          </div>

          <div>
            <span>LOGIN EMAIL</span>
            <strong>{user.email || "Not available"}</strong>
          </div>
        </section>

        <footer className="dashboard-footer">
          Auron CFO Copilot · Organization Profile
        </footer>
      </div>
    </MainLayout>
  );
}

export default OrganizationProfile;
