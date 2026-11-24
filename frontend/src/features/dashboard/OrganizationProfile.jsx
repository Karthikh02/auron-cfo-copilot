
import { useLocation, useNavigate } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import MainLayout from "../../components/layout/MainLayout";

const API_URL = "http://localhost:8000/api";

function OrganizationProfile() {
  const location = useLocation();
  const navigate = useNavigate();

  const user = location.state?.user;

  const fileInputRef = useRef(null);

  const organization = user?.organizations?.[0];

  const organizationName =
    organization?.organization_name ||
    organization?.name ||
    "Organization";

  const organizationId =
    organization?.organization_id ||
    organization?.id;

  const initialLogo =
    organization?.logo_url ||
    organization?.logo ||
    null;

  const [organizationLogo, setOrganizationLogo] = useState(initialLogo);
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) {
      navigate("/", { replace: true });
    }
  }, [user, navigate]);

  useEffect(() => {
    setOrganizationLogo(initialLogo);
  }, [initialLogo]);

  // Clean up the temporary preview URL.
  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  if (!user) return null;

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

  // Open the image selector.
  const handleLogoButtonClick = () => {
    fileInputRef.current?.click();
  };

  // Select and preview the image.
  const handleLogoChange = (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    setMessage("");
    setError("");

    const allowedTypes = [
      "image/png",
      "image/jpeg",
    ];

    if (!allowedTypes.includes(file.type)) {
      setError("Please select a PNG or JPG image.");
      event.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Image size must not exceed 5 MB.");
      event.target.value = "";
      return;
    }

    setSelectedFile(file);

    const newPreviewUrl = URL.createObjectURL(file);
    setPreviewUrl(newPreviewUrl);
  };

  // Get CSRF token from Django cookie.
  const getCSRFToken = () => {
    const cookieValue = document.cookie
      .split("; ")
      .find((row) => row.startsWith("csrftoken="));

    return cookieValue
      ? decodeURIComponent(cookieValue.split("=")[1])
      : "";
  };

  // Upload the selected logo to Django.
  const handleLogoUpload = async () => {
    if (!selectedFile) {
      setError("Please select an image first.");
      return;
    }

    if (!organizationId) {
      setError("Organization ID is not available.");
      return;
    }

    setUploading(true);
    setError("");
    setMessage("");

    try {
      const formData = new FormData();
      formData.append("logo", selectedFile);

      const response = await fetch(
  `${API_URL}/organizations/upload-logo/?organization_id=${organizationId}`,
        {
          method: "POST",
          credentials: "include",
          headers: {
            "X-CSRFToken": getCSRFToken(),
          },
          body: formData,
        }
      );

      const responseText = await response.text();

console.log("HTTP Status:", response.status);
console.log("Response:", responseText);

let data;

try {
  data = JSON.parse(responseText);
} catch {
  throw new Error(
    `Django returned HTML instead of JSON. HTTP Status: ${response.status}.`
  );
}

      if (!response.ok) {
        throw new Error(
          data.error ||
          data.detail ||
          data.logo?.[0] ||
          "Logo upload failed."
        );
      }

      // Display the newly uploaded logo.
      setOrganizationLogo(data.logo);

      setSelectedFile(null);
      setPreviewUrl(null);

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }

      setMessage("Organization logo updated successfully!");

    } catch (err) {
      console.error("Logo upload error:", err);
      setError(err.message || "Something went wrong.");
    } finally {
      setUploading(false);
    }
  };

  const handleCancelPreview = () => {
    setSelectedFile(null);
    setPreviewUrl(null);
    setError("");
    setMessage("");

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const displayedLogo = previewUrl || organizationLogo;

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

            <div className="organization-profile-logo-section">

              <div className="organization-profile-logo">
                {displayedLogo ? (
                  <img
                    src={displayedLogo}
                    alt={`${organizationName} logo`}
                  />
                ) : (
                  <span>
                    {organizationName.charAt(0).toUpperCase()}
                  </span>
                )}
              </div>

              <button
                type="button"
                className="organization-logo-update-button"
                onClick={handleLogoButtonClick}
                disabled={uploading}
              >
                {uploading ? "Uploading..." : "Update Logo"}
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept=".png,.jpg,.jpeg,image/png,image/jpeg"
                onChange={handleLogoChange}
                hidden
              />

              {selectedFile && (
                <div className="organization-logo-preview-actions">

                  <p>{selectedFile.name}</p>

                  <button
                    type="button"
                    onClick={handleLogoUpload}
                    disabled={uploading}
                  >
                    {uploading ? "Uploading..." : "Save Logo"}
                  </button>

                  <button
                    type="button"
                    onClick={handleCancelPreview}
                    disabled={uploading}
                  >
                    Cancel
                  </button>

                </div>
              )}

              {message && (
                <p className="organization-logo-success">
                  {message}
                </p>
              )}

              {error && (
                <p className="organization-logo-error">
                  {error}
                </p>
              )}

            </div>

            <div className="organization-profile-hero-info">
              <span className="organization-profile-label">
                COMPANY PROFILE
              </span>

              <h2>{organizationName}</h2>

              <p>
                Organization ID: {organizationId || "Not available"}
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
                <strong>{organizationId || "Not available"}</strong>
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
