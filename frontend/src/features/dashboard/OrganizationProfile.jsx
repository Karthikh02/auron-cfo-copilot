
// import { useLocation, useNavigate } from "react-router-dom";
// import { useEffect, useRef, useState } from "react";
// import MainLayout from "../../components/layout/MainLayout";

// const API_URL = "http://localhost:8000/api";

// function OrganizationProfile() {
//   const location = useLocation();
//   const navigate = useNavigate();

//   const user = location.state?.user;
//   const organization = user?.organizations?.[0];

//   const fileInputRef = useRef(null);

//   const organizationId =
//     organization?.organization_id || organization?.id;

//   const initialLogo =
//     organization?.logo_url || organization?.logo || null;

//   // Original organization details
//   const getInitialProfileData = () => ({
//     name:
//       organization?.organization_name ||
//       organization?.name ||
//       "",
//     business_type: organization?.business_type || "",
//     industry: organization?.industry || "",
//     country: organization?.country || "",
//     base_currency: organization?.base_currency || "",
//     financial_year_start:
//       organization?.financial_year_start?.slice(0, 10) || "",
//     timezone: organization?.timezone || "",
//     employee_count: organization?.employee_count ?? 0,
//     finance_contact: organization?.finance_contact || "",
//   });

//   const [profileData, setProfileData] = useState(
//     getInitialProfileData
//   );

//   const [originalProfileData, setOriginalProfileData] = useState(
//     getInitialProfileData
//   );

//   // Logo states
//   const [organizationLogo, setOrganizationLogo] = useState(initialLogo);
//   const [selectedFile, setSelectedFile] = useState(null);
//   const [previewUrl, setPreviewUrl] = useState(null);
//   const [uploading, setUploading] = useState(false);

//   // Edit states
//   const [isEditing, setIsEditing] = useState(false);
//   const [saving, setSaving] = useState(false);

//   const [message, setMessage] = useState("");
//   const [error, setError] = useState("");

//   useEffect(() => {
//     if (!user) {
//       navigate("/", { replace: true });
//     }
//   }, [user, navigate]);

//   useEffect(() => {
//     setOrganizationLogo(initialLogo);
//   }, [initialLogo]);

//   useEffect(() => {
//     return () => {
//       if (previewUrl) {
//         URL.revokeObjectURL(previewUrl);
//       }
//     };
//   }, [previewUrl]);

//   if (!user) return null;

//   const organizationName = profileData.name || "Organization";

//   const approvalStatus =
//     organization?.approval_status || "Not available";

//   const ownerName =
//     user.full_name || user.username || "Not available";

//   const role = organization?.role || "Not available";

//   // Status styling
//   const getStatusClass = (status) => {
//     if (status === "approved") return "org-status-approved";
//     if (status === "pending") return "org-status-pending";
//     if (status === "rejected") return "org-status-rejected";
//     return "org-status-default";
//   };

//   // CSRF token
//   const getCSRFToken = () => {
//     const cookieValue = document.cookie
//       .split("; ")
//       .find((row) => row.startsWith("csrftoken="));

//     return cookieValue
//       ? decodeURIComponent(cookieValue.split("=")[1])
//       : "";
//   };

//   // Field changes
//   const handleProfileChange = (event) => {
//     const { name, value } = event.target;

//     setProfileData((previous) => ({
//       ...previous,
//       [name]: value,
//     }));
//   };

//   // Start editing
//   const handleEditProfile = () => {
//     setOriginalProfileData({ ...profileData });
//     setMessage("");
//     setError("");
//     setIsEditing(true);
//   };

//   // Cancel editing
//   const handleCancelEdit = () => {
//     setProfileData({ ...originalProfileData });
//     setIsEditing(false);
//     setMessage("");
//     setError("");
//   };

//   // Save organization details
//   const handleSaveProfile = async (event) => {
//     event.preventDefault();

//     if (saving) return;

//     setSaving(true);
//     setError("");
//     setMessage("");

//     try {
//       const response = await fetch(
//         `${API_URL}/organizations/profile/`,
//         {
//           method: "PATCH",
//           credentials: "include",
//           headers: {
//             "Content-Type": "application/json",
//             "X-CSRFToken": getCSRFToken(),
//           },
//           body: JSON.stringify({
//             ...profileData,
//             employee_count: Number(profileData.employee_count),
//           }),
//         }
//       );

//       const responseText = await response.text();

//       let data = {};

//       try {
//         data = responseText ? JSON.parse(responseText) : {};
//       } catch {
//         throw new Error(
//           `Invalid server response. HTTP Status: ${response.status}`
//         );
//       }

//       if (!response.ok) {
//         const errorMessage =
//           data.detail ||
//           data.message ||
//           Object.entries(data)
//             .map(([field, errors]) => {
//               const errorText = Array.isArray(errors)
//                 ? errors.join(", ")
//                 : typeof errors === "string"
//                   ? errors
//                   : JSON.stringify(errors);

//               return `${field}: ${errorText}`;
//             })
//             .join("\n") ||
//           "Unable to update organization details.";

//         throw new Error(errorMessage);
//       }

//       const updatedData = {
//         name: data.name ?? profileData.name,
//         business_type:
//           data.business_type ?? profileData.business_type,
//         industry: data.industry ?? profileData.industry,
//         country: data.country ?? profileData.country,
//         base_currency:
//           data.base_currency ?? profileData.base_currency,
//         financial_year_start:
//           data.financial_year_start?.slice(0, 10) ??
//           profileData.financial_year_start,
//         timezone: data.timezone ?? profileData.timezone,
//         employee_count:
//           data.employee_count ?? profileData.employee_count,
//         finance_contact:
//           data.finance_contact ?? profileData.finance_contact,
//       };

//       setProfileData(updatedData);
//       setOriginalProfileData(updatedData);

//       setIsEditing(false);
//       setMessage("Organization details updated successfully!");

//     } catch (err) {
//       console.error("Organization update error:", err);
//       setError(err.message || "Something went wrong.");
//     } finally {
//       setSaving(false);
//     }
//   };

//   // Open logo selector
//   const handleLogoButtonClick = () => {
//     fileInputRef.current?.click();
//   };

//   // Select logo
//   const handleLogoChange = (event) => {
//     const file = event.target.files?.[0];

//     if (!file) return;

//     setMessage("");
//     setError("");

//     const allowedTypes = ["image/png", "image/jpeg"];

//     if (!allowedTypes.includes(file.type)) {
//       setError("Please select a PNG or JPG image.");
//       event.target.value = "";
//       return;
//     }

//     if (file.size > 5 * 1024 * 1024) {
//       setError("Image size must not exceed 5 MB.");
//       event.target.value = "";
//       return;
//     }

//     setSelectedFile(file);

//     const newPreviewUrl = URL.createObjectURL(file);
//     setPreviewUrl(newPreviewUrl);
//   };

//   // Upload logo
//   const handleLogoUpload = async () => {
//     if (!selectedFile) {
//       setError("Please select an image first.");
//       return;
//     }

//     if (!organizationId) {
//       setError("Organization ID is not available.");
//       return;
//     }

//     setUploading(true);
//     setError("");
//     setMessage("");

//     try {
//       const formData = new FormData();
//       formData.append("logo", selectedFile);

//       const response = await fetch(
//         `${API_URL}/organizations/upload-logo/?organization_id=${organizationId}`,
//         {
//           method: "POST",
//           credentials: "include",
//           headers: {
//             "X-CSRFToken": getCSRFToken(),
//           },
//           body: formData,
//         }
//       );

//       const responseText = await response.text();

//       let data;

//       try {
//         data = JSON.parse(responseText);
//       } catch {
//         throw new Error(
//           `Django returned HTML instead of JSON. HTTP Status: ${response.status}.`
//         );
//       }

//       if (!response.ok) {
//         throw new Error(
//           data.error ||
//           data.detail ||
//           data.logo?.[0] ||
//           "Logo upload failed."
//         );
//       }

//       setOrganizationLogo(data.logo);
//       setSelectedFile(null);
//       setPreviewUrl(null);

//       if (fileInputRef.current) {
//         fileInputRef.current.value = "";
//       }

//       setMessage("Organization logo updated successfully!");

//     } catch (err) {
//       console.error("Logo upload error:", err);
//       setError(err.message || "Something went wrong.");
//     } finally {
//       setUploading(false);
//     }
//   };

//   // Cancel logo preview
//   const handleCancelPreview = () => {
//     setSelectedFile(null);
//     setPreviewUrl(null);
//     setError("");
//     setMessage("");

//     if (fileInputRef.current) {
//       fileInputRef.current.value = "";
//     }
//   };

//   const displayedLogo = previewUrl || organizationLogo;

//   // Reusable organization field
//   const renderField = (label, name, type = "text") => (
//     <div className="organization-profile-detail">
//       <span>{label}</span>

//       {isEditing ? (
//         <input
//           type={type}
//           name={name}
//           value={profileData[name]}
//           onChange={handleProfileChange}
//           required={name !== "finance_contact"}
//           min={type === "number" ? "0" : undefined}
//           className="organization-profile-edit-input"
//         />
//       ) : (
//         <strong>
//           {profileData[name] || "Not available"}
//         </strong>
//       )}
//     </div>
//   );

//   return (
//     <MainLayout
//       user={user}
//       onLogout={() => navigate("/", { replace: true })}
//     >
//       <div className="organization-profile-page">

//         {/* PAGE HEADER */}

//         <div className="organization-profile-header">
//           <div>
//             <span className="dashboard-eyebrow">
//               ORGANIZATION MANAGEMENT
//             </span>

//             <h1>Organization Profile</h1>

//             <p>
//               Manage and view your organization's identity and account information.
//             </p>
//           </div>

//           <div className="organization-profile-header-badge">
//             <span className="organization-profile-header-icon">
//               ✓
//             </span>
//             Organization Account
//           </div>
//         </div>

//         {/* COMPANY PROFILE HERO */}

//         <section className="organization-profile-hero">

//           <div className="organization-profile-hero-left">

//             <div className="organization-profile-logo-section">

//               <div className="organization-profile-logo-row">

//                 <div className="organization-profile-logo">
//                   {displayedLogo ? (
//                     <img
//                       src={displayedLogo}
//                       alt={`${organizationName} logo`}
//                     />
//                   ) : (
//                     <span>
//                       {organizationName.charAt(0).toUpperCase()}
//                     </span>
//                   )}
//                 </div>

//                 <button
//                   type="button"
//                   className="organization-logo-update-button"
//                   onClick={handleLogoButtonClick}
//                   disabled={uploading}
//                 >
//                   {uploading ? "Uploading..." : "Update Logo"}
//                 </button>

//               </div>

//               <input
//                 ref={fileInputRef}
//                 type="file"
//                 accept=".png,.jpg,.jpeg,image/png,image/jpeg"
//                 onChange={handleLogoChange}
//                 hidden
//               />

//               {selectedFile && (
//                 <div className="organization-logo-preview-actions">

//                   <p>{selectedFile.name}</p>

//                   <button
//                     type="button"
//                     onClick={handleLogoUpload}
//                     disabled={uploading}
//                   >
//                     {uploading ? "Uploading..." : "Save Logo"}
//                   </button>

//                   <button
//                     type="button"
//                     onClick={handleCancelPreview}
//                     disabled={uploading}
//                   >
//                     Cancel
//                   </button>

//                 </div>
//               )}

//             </div>

//             <div className="organization-profile-hero-info">
//               <span className="organization-profile-label">
//                 COMPANY PROFILE
//               </span>

//               <h2>{organizationName}</h2>

//               <p>
//                 Organization ID: {organizationId || "Not available"}
//               </p>
//             </div>

//           </div>

//           <div className="organization-profile-hero-status">
//             <span>Account Status</span>

//             <strong className={getStatusClass(approvalStatus)}>
//               {approvalStatus}
//             </strong>
//           </div>

//         </section>

//         {/* PROFILE MESSAGES */}

//         {message && (
//           <p className="organization-logo-success">
//             {message}
//           </p>
//         )}

//         {error && (
//           <p className="organization-logo-error">
//             {error}
//           </p>
//         )}

//         {/* ORGANIZATION DETAILS */}

//         <form onSubmit={handleSaveProfile}>

//           <div className="organization-profile-section-heading">

//             <div>
//               <h2>Organization Details</h2>
//               <p>
//                 View and manage your registered organization information
//               </p>
//             </div>

//             {!isEditing && (
//               <button
//                 type="button"
//                 className="organization-profile-edit-btn"
//                 onClick={handleEditProfile}
//               >
//                 Edit Organization Details
//               </button>
//             )}

//           </div>

//           <div className="organization-profile-grid">

//             {/* COMPANY INFORMATION */}

//             <section className="organization-profile-card">

//               <div className="organization-profile-card-heading">

//                 <div className="organization-profile-icon">
//                   <span>C</span>
//                 </div>

//                 <div>
//                   <h2>Company Information</h2>
//                   <p>Registered organization details</p>
//                 </div>

//               </div>

//               <div className="organization-profile-details">

//                 {renderField("Company Name", "name")}

//                 <div className="organization-profile-detail">
//                   <span>Organization ID</span>
//                   <strong>
//                     {organizationId || "Not available"}
//                   </strong>
//                 </div>

//                 {renderField("Business Type", "business_type")}
//                 {renderField("Industry", "industry")}
//                 {renderField("Country", "country")}
//                 {renderField("Base Currency", "base_currency")}
//                 {renderField(
//                   "Financial Year Start",
//                   "financial_year_start",
//                   "date"
//                 )}
//                 {renderField("Timezone", "timezone")}
//                 {renderField(
//                   "Employee Count",
//                   "employee_count",
//                   "number"
//                 )}
//                 {renderField(
//                   "Finance Contact Email",
//                   "finance_contact",
//                   "email"
//                 )}

//                 <div className="organization-profile-detail">
//                   <span>Approval Status</span>

//                   <strong className={getStatusClass(approvalStatus)}>
//                     {approvalStatus}
//                   </strong>
//                 </div>

//               </div>

//               {isEditing && (
//                 <div className="organization-profile-edit-actions">

//                   <button
//                     type="submit"
//                     className="organization-profile-save-btn"
//                     disabled={saving}
//                   >
//                     {saving ? "Saving..." : "Save Changes"}
//                   </button>

//                   <button
//                     type="button"
//                     className="organization-profile-cancel-btn"
//                     onClick={handleCancelEdit}
//                     disabled={saving}
//                   >
//                     Cancel
//                   </button>

//                 </div>
//               )}

//             </section>

//             {/* OWNER INFORMATION */}

//             <section className="organization-profile-card">

//               <div className="organization-profile-card-heading">

//                 <div className="organization-profile-icon owner">
//                   <span>U</span>
//                 </div>

//                 <div>
//                   <h2>Owner Information</h2>
//                   <p>Primary account owner details</p>
//                 </div>

//               </div>

//               <div className="organization-profile-details">

//                 <div className="organization-profile-detail">
//                   <span>Owner Name</span>
//                   <strong>{ownerName}</strong>
//                 </div>

//                 <div className="organization-profile-detail">
//                   <span>Owner Email</span>
//                   <strong>{user.email || "Not available"}</strong>
//                 </div>

//                 <div className="organization-profile-detail">
//                   <span>Account Role</span>
//                   <strong>{role}</strong>
//                 </div>

//               </div>

//             </section>

//           </div>

//         </form>

//         {/* ACCOUNT SUMMARY */}

//         <section className="organization-profile-summary-section">

//           <div className="organization-profile-section-heading">
//             <div>
//               <h2>Account Summary</h2>
//               <p>Overview of your organization account</p>
//             </div>
//           </div>

//           <div className="organization-profile-summary">

//             <div className="organization-profile-summary-item">
//               <span>ACCOUNT TYPE</span>
//               <strong>Organization Account</strong>
//             </div>

//             <div className="organization-profile-summary-item">
//               <span>USER ROLE</span>
//               <strong>{role}</strong>
//             </div>

//             <div className="organization-profile-summary-item">
//               <span>LOGIN EMAIL</span>
//               <strong>{user.email || "Not available"}</strong>
//             </div>

//           </div>

//         </section>

//         {/* FOOTER */}

//         <footer className="dashboard-footer">
//           Auron CFO Copilot · Organization Profile
//         </footer>

//       </div>
//     </MainLayout>
//   );
// }

// export default OrganizationProfile;


























import { useLocation, useNavigate } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import MainLayout from "../../components/layout/MainLayout";

const API_URL = "http://localhost:8000/api";

function buildInitialProfile(organization, user) {
  return {
    name:
      organization?.organization_name ||
      organization?.name ||
      "",
    business_type: organization?.business_type || "",
    industry: organization?.industry || "",
    country: organization?.country || "",
    base_currency: organization?.base_currency || "",
    financial_year_start:
      organization?.financial_year_start?.slice(0, 10) || "",
    timezone: organization?.timezone || "",
    employee_count: organization?.employee_count ?? 0,
    finance_contact: organization?.finance_contact || "",
    owner_name:
      organization?.owner_name ||
      user?.full_name ||
      user?.username ||
      "",
    owner_email:
      organization?.owner_email ||
      user?.email ||
      "",
  };
}

function getStatusClass(status) {
  if (status === "approved") return "org-status-approved";
  if (status === "pending") return "org-status-pending";
  if (status === "rejected") return "org-status-rejected";
  return "org-status-default";
}

function getCSRFToken() {
  const cookieValue = document.cookie
    .split("; ")
    .find((row) => row.startsWith("csrftoken="));

  return cookieValue ? decodeURIComponent(cookieValue.split("=")[1]) : "";
}

function OrganizationProfile() {
  const location = useLocation();
  const navigate = useNavigate();

  const user = location.state?.user;
  const organization = user?.organizations?.[0];
  const fileInputRef = useRef(null);

  const organizationId = organization?.organization_id || organization?.id;
  const initialLogo = organization?.logo_url || organization?.logo || null;

  const [profileData, setProfileData] = useState(() =>
    buildInitialProfile(organization, user)
  );
  const [originalProfileData, setOriginalProfileData] = useState(() =>
    buildInitialProfile(organization, user)
  );

  // Logo states
  const [organizationLogo, setOrganizationLogo] = useState(initialLogo);
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [uploading, setUploading] = useState(false);

  // Separate modal state: null | "organization" | "owner"
  const [activeModal, setActiveModal] = useState(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [modalError, setModalError] = useState("");

  useEffect(() => {
    if (!user) {
      navigate("/", { replace: true });
    }
  }, [user, navigate]);

  useEffect(() => {
    setOrganizationLogo(initialLogo);
  }, [initialLogo]);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const handleCloseModal = () => {
    setProfileData({ ...originalProfileData });
    setActiveModal(null);
    setModalError("");
  };

  useEffect(() => {
    if (!activeModal) return;
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !saving) {
        setProfileData({ ...originalProfileData });
        setActiveModal(null);
        setModalError("");
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeModal, saving, originalProfileData]);

  if (!user) return null;

  const organizationName = profileData.name || "Your Organization";
  const approvalStatus = organization?.approval_status || "approved";
  const ownerName = profileData.owner_name || "Not available";
  const ownerEmail = profileData.owner_email || "Not available";
  const role = organization?.role || "Owner";
  const displayedLogo = previewUrl || organizationLogo;

  const handleProfileChange = (event) => {
    const { name, value } = event.target;
    setProfileData((prev) => ({ ...prev, [name]: value }));
  };

  const openModal = (modalType) => {
    setOriginalProfileData({ ...profileData });
    setMessage("");
    setError("");
    setModalError("");
    setActiveModal(modalType);
  };

  const handleSaveProfile = async (event) => {
    event.preventDefault();
    if (saving) return;

    setSaving(true);
    setModalError("");
    setMessage("");

    const payload =
      activeModal === "owner"
        ? {
            owner_name: profileData.owner_name,
            owner_email: profileData.owner_email,
          }
        : {
            name: profileData.name,
            business_type: profileData.business_type,
            industry: profileData.industry,
            country: profileData.country,
            base_currency: profileData.base_currency,
            financial_year_start: profileData.financial_year_start,
            timezone: profileData.timezone,
            employee_count: Number(profileData.employee_count) || 0,
            finance_contact: profileData.finance_contact,
          };

    try {
      const response = await fetch(`${API_URL}/organizations/profile/`, {
        method: "PATCH",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "X-CSRFToken": getCSRFToken(),
        },
        body: JSON.stringify(payload),
      });

      const responseText = await response.text();
      let data = {};

      try {
        data = responseText ? JSON.parse(responseText) : {};
      } catch {
        throw new Error(`Invalid server response. HTTP Status: ${response.status}`);
      }

      if (!response.ok) {
        const errorMessage =
          data.detail ||
          data.message ||
          Object.entries(data)
            .map(([field, errors]) => {
              const text = Array.isArray(errors)
                ? errors.join(", ")
                : typeof errors === "string"
                  ? errors
                  : JSON.stringify(errors);
              return `${field}: ${text}`;
            })
            .join("\n") ||
          "Unable to save changes.";

        throw new Error(errorMessage);
      }

      const updatedData = {
        ...profileData,
        name: data.name ?? profileData.name,
        business_type: data.business_type ?? profileData.business_type,
        industry: data.industry ?? profileData.industry,
        country: data.country ?? profileData.country,
        base_currency: data.base_currency ?? profileData.base_currency,
        financial_year_start:
          data.financial_year_start?.slice(0, 10) ??
          profileData.financial_year_start,
        timezone: data.timezone ?? profileData.timezone,
        employee_count: data.employee_count ?? profileData.employee_count,
        finance_contact: data.finance_contact ?? profileData.finance_contact,
        owner_name: data.owner_name ?? profileData.owner_name,
        owner_email: data.owner_email ?? profileData.owner_email,
      };

      setProfileData(updatedData);
      setOriginalProfileData(updatedData);
      setActiveModal(null);
      setMessage(
        activeModal === "owner"
          ? "Owner information updated successfully."
          : "Organization details updated successfully."
      );
    } catch (err) {
      console.error("Profile update error:", err);
      setModalError(err.message || "Something went wrong.");
    } finally {
      setSaving(false);
    }
  };

  const handleLogoButtonClick = () => {
    fileInputRef.current?.click();
  };

  const handleLogoChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setMessage("");
    setError("");

    if (!["image/png", "image/jpeg"].includes(file.type)) {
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
    setPreviewUrl(URL.createObjectURL(file));
  };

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
      let data;

      try {
        data = JSON.parse(responseText);
      } catch {
        throw new Error(
          `Server returned non-JSON response. HTTP Status: ${response.status}.`
        );
      }

      if (!response.ok) {
        throw new Error(
          data.error || data.detail || data.logo?.[0] || "Logo upload failed."
        );
      }

      setOrganizationLogo(data.logo);
      setSelectedFile(null);
      setPreviewUrl(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      setMessage("Organization logo updated successfully.");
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
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  return (
    <MainLayout
      user={user}
      onLogout={() => navigate("/", { replace: true })}
    >
      <div className="organization-profile-page org-dashboard-view">
        {/* TOP DASHBOARD HEADER */}
        <header className="organization-profile-header org-dashboard-header">
          <div>
            <span className="dashboard-eyebrow">ORGANIZATION MANAGEMENT</span>
            <h1>Organization Profile</h1>
            <p>Manage your company information and settings</p>
          </div>

          <div className="organization-profile-header-actions">
            <strong className={getStatusClass(approvalStatus)}>
              {approvalStatus}
            </strong>

            <button
              type="button"
              className="organization-profile-edit-btn"
              onClick={() => openModal("organization")}
            >
              Edit
            </button>
          </div>
        </header>

        {/* HERO OVERVIEW CARD */}
        <section className="organization-profile-hero org-dashboard-hero">
          <div className="organization-profile-hero-left">
            <div className="organization-profile-logo-section">
              <div className="organization-profile-logo-row">
                <div className="organization-profile-logo">
                  {displayedLogo ? (
                    <img
                      src={displayedLogo}
                      alt={`${organizationName} logo`}
                    />
                  ) : (
                    <span>{organizationName.charAt(0).toUpperCase() || "A"}</span>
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
              </div>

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
            </div>

            <div className="organization-profile-hero-info">
              <span className="organization-profile-label">COMPANY PROFILE</span>
              <h2>{organizationName}</h2>
              <p>Organization ID: {organizationId || "ORG-001"}</p>
              <div className="organization-profile-hero-meta">
                <span>Active organization</span>
                <span>·</span>
                <span>Role: {role}</span>
              </div>
            </div>
          </div>

          <div className="organization-profile-hero-status">
            <span>Account Status</span>
            <strong className={getStatusClass(approvalStatus)}>
              {approvalStatus}
            </strong>
          </div>
        </section>

        {/* QUICK METRIC STRIP */}
        <section className="org-kpi-strip" aria-label="Organization overview metrics">
          <div className="org-kpi-card">
            <span>Base Currency</span>
            <strong>{profileData.base_currency || "INR"}</strong>
            <small>Primary ledger currency</small>
          </div>

          <div className="org-kpi-card">
            <span>Financial Year Start</span>
            <strong>{profileData.financial_year_start || "April – March"}</strong>
            <small>Fiscal calendar anchor</small>
          </div>

          <div className="org-kpi-card">
            <span>Team Size</span>
            <strong>{profileData.employee_count ?? 0}</strong>
            <small>Registered headcount</small>
          </div>

          <div className="org-kpi-card">
            <span>Primary Administrator</span>
            <strong>{ownerName}</strong>
            <small>{ownerEmail}</small>
          </div>
        </section>

        {/* FEEDBACK MESSAGES */}
        {message && <p className="organization-logo-success">{message}</p>}
        {error && <p className="organization-logo-error">{error}</p>}

        {/* MAIN CARDS GRID */}
        <div className="organization-profile-grid">
          {/* COMPANY INFORMATION */}
          <section className="organization-profile-card">
            <div className="organization-profile-card-heading">
              <div className="organization-profile-card-title-group">
                <div className="organization-profile-icon">
                  <span>C</span>
                </div>
                <div>
                  <h2>Company Information</h2>
                  <p>Core business identity and registration details</p>
                </div>
              </div>
            </div>

            <div className="organization-profile-details">
              <div className="organization-profile-detail">
                <span>Company Name</span>
                <strong>{profileData.name || "Not available"}</strong>
              </div>
              <div className="organization-profile-detail">
                <span>Business Type</span>
                <strong>{profileData.business_type || "Not available"}</strong>
              </div>
              <div className="organization-profile-detail">
                <span>Industry</span>
                <strong>{profileData.industry || "Not available"}</strong>
              </div>
              <div className="organization-profile-detail">
                <span>Country</span>
                <strong>{profileData.country || "Not available"}</strong>
              </div>
              <div className="organization-profile-detail">
                <span>Employee Count</span>
                <strong>{profileData.employee_count ?? "Not available"}</strong>
              </div>
              <div className="organization-profile-detail">
                <span>Finance Contact</span>
                <strong>{profileData.finance_contact || "Not available"}</strong>
              </div>
            </div>
          </section>

          {/* FINANCIAL SETTINGS */}
          <section className="organization-profile-card">
            <div className="organization-profile-card-heading">
              <div className="organization-profile-card-title-group">
                <div className="organization-profile-icon financial">
                  <span>₹</span>
                </div>
                <div>
                  <h2>Financial Settings</h2>
                  <p>Accounting currency and fiscal year calendar</p>
                </div>
              </div>
            </div>

            <div className="organization-profile-details">
              <div className="organization-profile-detail">
                <span>Base Currency</span>
                <strong>{profileData.base_currency || "Not available"}</strong>
              </div>
              <div className="organization-profile-detail">
                <span>Financial Year Start</span>
                <strong>
                  {profileData.financial_year_start || "Not available"}
                </strong>
              </div>
              <div className="organization-profile-detail">
                <span>Timezone</span>
                <strong>{profileData.timezone || "Not available"}</strong>
              </div>
            </div>
          </section>

          {/* OWNER INFORMATION */}
          <section className="organization-profile-card organization-profile-card-full">
            <div className="organization-profile-card-heading">
              <div className="organization-profile-card-title-group">
                <div className="organization-profile-icon owner">
                  <span>U</span>
                </div>
                <div>
                  <h2>Owner Information</h2>
                  <p>Primary Administrator account details</p>
                </div>
              </div>

              <button
                type="button"
                className="organization-profile-cancel-btn"
                onClick={() => openModal("owner")}
              >
                Edit Owner
              </button>
            </div>

            <div className="organization-profile-details">
              <div className="organization-profile-detail">
                <span>Primary Administrator</span>
                <strong>
                  {ownerName} ({ownerEmail})
                </strong>
              </div>

              <div className="organization-profile-detail">
                <span>Account Role</span>
                <strong>{role}</strong>
              </div>
            </div>
          </section>
        </div>

        {/* FOOTER */}
        <footer className="organization-profile-note">
          Auron CFO Copilot · Organization Profile
        </footer>

        {/* MODAL 1: EDIT ORGANIZATION & FINANCIAL SETTINGS */}
        {activeModal === "organization" && (
          <div
            className="organization-modal-overlay"
            onClick={() => !saving && handleCloseModal()}
          >
            <div
              className="organization-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="edit-org-modal-title"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="organization-modal-header">
                <div>
                  <span className="dashboard-eyebrow">EDIT ORGANIZATION</span>
                  <h2 id="edit-org-modal-title">Edit Organization Details</h2>
                  <p>Update company identity and financial settings</p>
                </div>

                <button
                  type="button"
                  className="organization-modal-close"
                  aria-label="Close modal"
                  onClick={handleCloseModal}
                  disabled={saving}
                >
                  ×
                </button>
              </div>

              {modalError && (
                <p className="organization-logo-error organization-modal-alert">
                  {modalError}
                </p>
              )}

              <form onSubmit={handleSaveProfile} className="organization-modal-form">
                <div className="organization-modal-body">
                  <h3 className="organization-modal-section-title">
                    Company Information
                  </h3>

                  <div className="organization-modal-grid">
                    <div className="organization-profile-edit-field">
                      <label htmlFor="org-name">Company Name</label>
                      <input
                        id="org-name"
                        type="text"
                        name="name"
                        value={profileData.name}
                        onChange={handleProfileChange}
                        required
                      />
                    </div>

                    <div className="organization-profile-edit-field">
                      <label htmlFor="org-business-type">Business Type</label>
                      <input
                        id="org-business-type"
                        type="text"
                        name="business_type"
                        value={profileData.business_type}
                        onChange={handleProfileChange}
                        required
                      />
                    </div>

                    <div className="organization-profile-edit-field">
                      <label htmlFor="org-industry">Industry</label>
                      <input
                        id="org-industry"
                        type="text"
                        name="industry"
                        value={profileData.industry}
                        onChange={handleProfileChange}
                        required
                      />
                    </div>

                    <div className="organization-profile-edit-field">
                      <label htmlFor="org-country">Country</label>
                      <input
                        id="org-country"
                        type="text"
                        name="country"
                        value={profileData.country}
                        onChange={handleProfileChange}
                        required
                      />
                    </div>

                    <div className="organization-profile-edit-field">
                      <label htmlFor="org-employees">Employee Count</label>
                      <input
                        id="org-employees"
                        type="number"
                        name="employee_count"
                        min="0"
                        value={profileData.employee_count}
                        onChange={handleProfileChange}
                        required
                      />
                    </div>

                    <div className="organization-profile-edit-field">
                      <label htmlFor="org-finance-contact">Finance Contact</label>
                      <input
                        id="org-finance-contact"
                        type="email"
                        name="finance_contact"
                        value={profileData.finance_contact}
                        onChange={handleProfileChange}
                      />
                    </div>
                  </div>

                  <h3 className="organization-modal-section-title">
                    Financial Settings
                  </h3>

                  <div className="organization-modal-grid">
                    <div className="organization-profile-edit-field">
                      <label htmlFor="org-currency">Base Currency</label>
                      <input
                        id="org-currency"
                        type="text"
                        name="base_currency"
                        value={profileData.base_currency}
                        onChange={handleProfileChange}
                        required
                      />
                    </div>

                    <div className="organization-profile-edit-field">
                      <label htmlFor="org-fy-start">Financial Year Start</label>
                      <input
                        id="org-fy-start"
                        type="date"
                        name="financial_year_start"
                        value={profileData.financial_year_start}
                        onChange={handleProfileChange}
                        required
                      />
                    </div>

                    <div className="organization-profile-edit-field organization-modal-field-wide">
                      <label htmlFor="org-timezone">Timezone</label>
                      <input
                        id="org-timezone"
                        type="text"
                        name="timezone"
                        value={profileData.timezone}
                        onChange={handleProfileChange}
                      />
                    </div>
                  </div>
                </div>

                <div className="organization-modal-footer">
                  <button
                    type="button"
                    className="organization-profile-cancel-btn"
                    onClick={handleCloseModal}
                    disabled={saving}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="organization-profile-save-btn"
                    disabled={saving}
                  >
                    {saving ? "Saving..." : "Save Changes"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* MODAL 2: SEPARATE EDIT OWNER INFORMATION */}
        {activeModal === "owner" && (
          <div
            className="organization-modal-overlay"
            onClick={() => !saving && handleCloseModal()}
          >
            <div
              className="organization-modal organization-modal-compact"
              role="dialog"
              aria-modal="true"
              aria-labelledby="edit-owner-modal-title"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="organization-modal-header">
                <div>
                  <span className="dashboard-eyebrow">OWNER ACCOUNT</span>
                  <h2 id="edit-owner-modal-title">Edit Owner Information</h2>
                  <p>Update Primary Administrator name and registered email</p>
                </div>

                <button
                  type="button"
                  className="organization-modal-close"
                  aria-label="Close modal"
                  onClick={handleCloseModal}
                  disabled={saving}
                >
                  ×
                </button>
              </div>

              {modalError && (
                <p className="organization-logo-error organization-modal-alert">
                  {modalError}
                </p>
              )}

              <form onSubmit={handleSaveProfile} className="organization-modal-form">
                <div className="organization-modal-body">
                  <div className="organization-modal-grid">
                    <div className="organization-profile-edit-field organization-modal-field-wide">
                      <label htmlFor="org-owner-name">Owner Name</label>
                      <input
                        id="org-owner-name"
                        type="text"
                        name="owner_name"
                        value={profileData.owner_name}
                        onChange={handleProfileChange}
                        required
                      />
                    </div>

                    <div className="organization-profile-edit-field organization-modal-field-wide">
                      <label htmlFor="org-owner-email">Owner Email</label>
                      <input
                        id="org-owner-email"
                        type="email"
                        name="owner_email"
                        value={profileData.owner_email}
                        onChange={handleProfileChange}
                        required
                      />
                    </div>
                  </div>
                </div>

                <div className="organization-modal-footer">
                  <button
                    type="button"
                    className="organization-profile-cancel-btn"
                    onClick={handleCloseModal}
                    disabled={saving}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="organization-profile-save-btn"
                    disabled={saving}
                  >
                    {saving ? "Saving..." : "Save Owner"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </MainLayout>
  );
}

export default OrganizationProfile;