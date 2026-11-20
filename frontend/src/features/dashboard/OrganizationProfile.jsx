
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

  console.log("Organization Data:", organization);
console.log("Organization Logo:", organization?.logo);
console.log("Organization Logo URL:", organization?.logo_url);

  const organizationName =
    organization?.organization_name ||
    organization?.name ||
    "Organization";

  const organizationId =
    organization?.organization_id ||
    organization?.id ||
    "Not available";

  const organizationLogo =
    organization?.logo_url ||
    organization?.logo ||
    null;

  const approvalStatus =
    organization?.approval_status || "Not available";

  const ownerName =
    user.full_name ||
    user.username ||
    "Not available";

  const role =
    organization?.role || "Not available";

  const getStatusClass = (status) => {
    if (status === "approved") return "org-status-approved";
    if (status === "pending") return "org-status-pending";
    if (status === "rejected") return "org-status-rejected";
    return "org-status-default";
  };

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
              Manage and view your organization's identity and account information.
            </p>
          </div>

          <div className="organization-profile-header-badge">
            <span className="organization-profile-header-icon">
              ✓
            </span>
            Organization Account
          </div>
        </div>

        {/* COMPANY PROFILE HERO */}

        <section className="organization-profile-hero">

          <div className="organization-profile-hero-left">

            <div className="organization-profile-logo">
              {organizationLogo ? (
                <img
                  src={organizationLogo}
                  alt={`${organizationName} logo`}
                />
              ) : (
                <span>
                  {organizationName.charAt(0).toUpperCase()}
                </span>
              )}
            </div>

            <div className="organization-profile-hero-info">
              <span className="organization-profile-label">
                COMPANY PROFILE
              </span>

              <h2>{organizationName}</h2>

              <p>
                Organization ID: {organizationId}
              </p>
            </div>

          </div>

          <div className="organization-profile-hero-status">
            <span>Account Status</span>

            <strong className={getStatusClass(approvalStatus)}>
              {approvalStatus}
            </strong>
          </div>

        </section>

        {/* PROFILE INFORMATION */}

        <div className="organization-profile-grid">

          {/* COMPANY INFORMATION */}

          <section className="organization-profile-card">

            <div className="organization-profile-card-heading">
              <div className="organization-profile-icon">
                <span>C</span>
              </div>

              <div>
                <h2>Company Information</h2>
                <p>Registered organization details</p>
              </div>
            </div>

            <div className="organization-profile-details">

              <div className="organization-profile-detail">
                <span>Company Name</span>
                <strong>{organizationName}</strong>
              </div>

              <div className="organization-profile-detail">
                <span>Organization ID</span>
                <strong>{organizationId}</strong>
              </div>

              <div className="organization-profile-detail">
                <span>Approval Status</span>
                <strong className={getStatusClass(approvalStatus)}>
                  {approvalStatus}
                </strong>
              </div>

            </div>

          </section>

          {/* OWNER INFORMATION */}

          <section className="organization-profile-card">

            <div className="organization-profile-card-heading">
              <div className="organization-profile-icon owner">
                <span>U</span>
              </div>

              <div>
                <h2>Owner Information</h2>
                <p>Primary account owner details</p>
              </div>
            </div>

            <div className="organization-profile-details">

              <div className="organization-profile-detail">
                <span>Owner Name</span>
                <strong>{ownerName}</strong>
              </div>

              <div className="organization-profile-detail">
                <span>Owner Email</span>
                <strong>{user.email || "Not available"}</strong>
              </div>

              <div className="organization-profile-detail">
                <span>Account Role</span>
                <strong>{role}</strong>
              </div>

            </div>

          </section>

        </div>

        {/* ACCOUNT SUMMARY */}

        <section className="organization-profile-summary-section">

          <div className="organization-profile-section-heading">
            <div>
              <h2>Account Summary</h2>
              <p>Overview of your organization account</p>
            </div>
          </div>

          <div className="organization-profile-summary">

            <div className="organization-profile-summary-item">
              <span>ACCOUNT TYPE</span>
              <strong>Organization Account</strong>
            </div>

            <div className="organization-profile-summary-item">
              <span>USER ROLE</span>
              <strong>{role}</strong>
            </div>

            <div className="organization-profile-summary-item">
              <span>LOGIN EMAIL</span>
              <strong>{user.email || "Not available"}</strong>
            </div>

          </div>

        </section>

        {/* FOOTER */}

        <footer className="dashboard-footer">
          Auron CFO Copilot · Organization Profile
        </footer>

      </div>
    </MainLayout>
  );
}

export default OrganizationProfile;
