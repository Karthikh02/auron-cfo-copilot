import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import MainLayout from "../../components/layout/MainLayout";
import { apiRequest, setOrganisationId } from "../auth/AuthService";

function getInitialOrganizationId(user) {
  const firstOrg = Array.isArray(user?.organizations)
    ? user.organizations[0]
    : null;

  const storedId =
    typeof window !== "undefined"
      ? localStorage.getItem("org_id") ||
        localStorage.getItem("X-Organisation-ID") ||
        localStorage.getItem("organization_id") ||
        localStorage.getItem("organisation_id")
      : null;

  return (
    firstOrg?.organization_id ??
    firstOrg?.organization?.id ??
    firstOrg?.id ??
    user?.organization_id ??
    user?.organization?.id ??
    storedId ??
    null
  );
}

function Branches() {
  const location = useLocation();
  const navigate = useNavigate();

  const user = location.state?.user;

  const [organizationId, setOrganizationIdState] = useState(() =>
    getInitialOrganizationId(user)
  );

  // Data states
  const [branches, setBranches] = useState([]);
  const [departments, setDepartments] = useState([]);

  // Form states
  const [editingId, setEditingId] = useState(null);
  const [branchName, setBranchName] = useState("");
  const [department, setDepartment] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [country, setCountry] = useState("");

  // Search and filter states
  const [searchTerm, setSearchTerm] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");

  // Other states
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [limitDialog, setLimitDialog] = useState(null);

  // Convert API response into an array
  const getList = (data) => {
    return Array.isArray(data) ? data : data?.results || [];
  };

  const ensureOrganizationId = async () => {
    let resolvedId = getInitialOrganizationId(user) || organizationId;

    if (!resolvedId) {
      try {
        const orgData = await apiRequest("/organizations/");
        const orgList = getList(orgData);
        if (orgList.length > 0) {
          resolvedId =
            orgList[0].organization_id ??
            orgList[0].organization?.id ??
            orgList[0].id ??
            null;
        }
      } catch (_) {
        // Ignore and fall back to null check
      }
    }

    if (resolvedId) {
      setOrganizationIdState(resolvedId);
      setOrganisationId(resolvedId);
    }

    return resolvedId;
  };

  // Fetch branches
  const fetchBranches = async (activeOrgId) => {
    try {
      const data = await apiRequest("/organizations/branches/");
      const branchList = getList(data);

      const organizationBranches = branchList.filter((item) => {
        const itemOrganizationId =
          typeof item.organization === "object"
            ? item.organization?.id
            : item.organization;

        return (
          !activeOrgId ||
          itemOrganizationId == null ||
          String(itemOrganizationId) === String(activeOrgId)
        );
      });

      setBranches(organizationBranches);
    } catch (err) {
      setError(err.message || "Failed to load branches.");
    }
  };

  // Fetch departments
  const fetchDepartments = async (activeOrgId) => {
    try {
      const data = await apiRequest("/organizations/departments/");
      const departmentList = getList(data);

      const organizationDepartments = departmentList.filter((item) => {
        const itemOrganizationId =
          typeof item.organization === "object"
            ? item.organization?.id
            : item.organization;

        return (
          !activeOrgId ||
          itemOrganizationId == null ||
          String(itemOrganizationId) === String(activeOrgId)
        );
      });

      setDepartments(organizationDepartments);
    } catch (err) {
      setError(err.message || "Failed to load departments.");
    }
  };

  // Load page data
  const loadPageData = async () => {
    setLoading(true);
    setError("");

    const activeOrgId = await ensureOrganizationId();

    if (!activeOrgId) {
      setError("Organization information is not available.");
      setLoading(false);
      return;
    }

    await Promise.all([
      fetchBranches(activeOrgId),
      fetchDepartments(activeOrgId),
    ]);

    setLoading(false);
  };

  useEffect(() => {
    if (!user) {
      navigate("/", { replace: true });
      return;
    }

    loadPageData();
  }, [user, navigate]);

  // Reset form
  const resetForm = () => {
    setEditingId(null);
    setBranchName("");
    setDepartment("");
    setAddress("");
    setCity("");
    setState("");
    setCountry("");
  };

  // Edit branch
  const handleEdit = (item) => {
    setEditingId(item.id);
    setBranchName(item.branch_name);
    setDepartment(item.department ? String(item.department) : "");
    setAddress(item.address);
    setCity(item.city);
    setState(item.state);
    setCountry(item.country);

    setError("");
    setSuccess("");

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  // Add or update branch
  const handleSubmit = async (e) => {
    e.preventDefault();

    setError("");
    setSuccess("");
    setLimitDialog(null);

    if (
      !branchName.trim() ||
      !address.trim() ||
      !city.trim() ||
      !state.trim() ||
      !country.trim()
    ) {
      setError("Please complete all required fields.");
      return;
    }

    const activeOrgId = await ensureOrganizationId();
    if (!activeOrgId) {
      setError("Organization information is not available.");
      return;
    }

    const payload = {
      organization: activeOrgId,
      branch_name: branchName.trim(),
      department: department ? Number(department) : null,
      address: address.trim(),
      city: city.trim(),
      state: state.trim(),
      country: country.trim(),
    };

    setSaving(true);

    try {
      if (editingId !== null) {
        delete payload.organization;

        await apiRequest(
          `/organizations/branches/${editingId}/`,
          {
            method: "PATCH",
            body: JSON.stringify(payload),
          }
        );

        setSuccess("Branch updated successfully.");
      } else {
        await apiRequest("/organizations/branches/", {
          method: "POST",
          body: JSON.stringify(payload),
        });

        setSuccess("Branch created successfully.");
      }

      resetForm();
      await fetchBranches(activeOrgId);
    } catch (err) {
      const responseData = err.responseData;
      const limitData = responseData?.upgrade_required
        ? responseData
        : responseData?.detail;

      if (limitData?.upgrade_required) {
        setLimitDialog({
          message:
            typeof limitData.detail === "string"
              ? limitData.detail
              : typeof limitData.error === "string"
                ? limitData.error
                : err.message || "Your current plan has reached its branch limit.",
          requiredPlan: limitData.required_plan,
        });
      } else {
        setError(err.message || "Failed to save branch.");
      }
    } finally {
      setSaving(false);
    }
  };

  // Activate or deactivate branch
  const handleStatusChange = async (item) => {
    setError("");
    setSuccess("");

    const updatedStatus = !item.is_active;

    try {
      await apiRequest(
        `/organizations/branches/${item.id}/`,
        {
          method: "PATCH",
          body: JSON.stringify({
            is_active: updatedStatus,
          }),
        }
      );

      setSuccess(
        updatedStatus
          ? "Branch activated successfully."
          : "Branch deactivated successfully."
      );

      await fetchBranches(organizationId);
    } catch (err) {
      setError(err.message || "Failed to update branch status.");
    }
  };

  // Filter branches
  const filteredBranches = branches.filter((item) => {
    const matchesSearch =
      item.branch_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.city?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.state?.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatus =
      filterStatus === "all" ||
      (filterStatus === "active" && item.is_active) ||
      (filterStatus === "inactive" && !item.is_active);

    return matchesSearch && matchesStatus;
  });

  // Department name
  const getDepartmentName = (departmentId) => {
    const selectedDepartment = departments.find(
      (item) => String(item.id) === String(departmentId)
    );

    return selectedDepartment?.name || "-";
  };

  // Summary counts
  const activeCount = branches.filter((item) => item.is_active).length;
  const inactiveCount = branches.length - activeCount;

  if (!user) {
    return null;
  }

  return (
    <MainLayout
      user={user}
      onLogout={() => navigate("/", { replace: true })}
    >
      <div className="branches-page">
        {limitDialog && (
          <div
            className="subscription-limit-overlay"
            onClick={() => setLimitDialog(null)}
          >
            <section
              className="subscription-limit-dialog"
              role="dialog"
              aria-modal="true"
              aria-labelledby="branch-limit-title"
              onClick={(event) => event.stopPropagation()}
            >
              <button
                type="button"
                className="subscription-limit-close"
                onClick={() => setLimitDialog(null)}
                aria-label="Close upgrade message"
              >
                ×
              </button>
              <span className="subscription-limit-eyebrow">
                PLAN LIMIT REACHED
              </span>
              <h2 id="branch-limit-title">Upgrade to add more branches</h2>
              <p>{limitDialog.message}</p>
              <div className="subscription-limit-actions">
                <button
                  type="button"
                  className="branches-primary-btn"
                  onClick={() =>
                    navigate("/subscription", { state: { user } })
                  }
                >
                  {limitDialog.requiredPlan === "starter"
                    ? "View Starter · ₹1,499/month"
                    : limitDialog.requiredPlan === "growth"
                      ? "View Growth · ₹3,999/month"
                      : limitDialog.requiredPlan === "business"
                        ? "View Business · ₹9,999/month"
                        : "View paid plans"}
                </button>
                <button
                  type="button"
                  className="branches-secondary-btn"
                  onClick={() => setLimitDialog(null)}
                >
                  Close
                </button>
              </div>
            </section>
          </div>
        )}

        {/* Page Header */}
        <div className="branches-header">
          <div>
            <span className="branches-eyebrow">
              ORGANIZATION MANAGEMENT
            </span>

            <h1>Branches Management</h1>

            <p>
              Manage your organization's branches and their details.
            </p>
          </div>

          <button
            type="button"
            className="branches-refresh-btn"
            onClick={loadPageData}
            disabled={loading}
          >
            {loading ? "Refreshing..." : "Refresh Branches"}
          </button>
        </div>

        {/* Alerts */}
        {error && (
          <div className="branches-alert branches-alert-error">
            {error}
          </div>
        )}

        {success && (
          <div className="branches-alert branches-alert-success">
            {success}
          </div>
        )}

        {/* Summary Cards */}
        <div className="branches-summary-grid">
          <div className="branches-summary-card">
            <span>Total Branches</span>
            <h2>{branches.length}</h2>
            <p>Registered branches</p>
          </div>

          <div className="branches-summary-card">
            <span>Active Branches</span>
            <h2>{activeCount}</h2>
            <p>Currently active</p>
          </div>

          <div className="branches-summary-card">
            <span>Inactive Branches</span>
            <h2>{inactiveCount}</h2>
            <p>Currently inactive</p>
          </div>
        </div>

        {/* Add / Edit Branch Form */}
        <section className="branches-section">
          <div className="branches-section-heading">
            <div>
              <h2>
                {editingId !== null ? "Edit Branch" : "Add New Branch"}
              </h2>

              <p>
                Enter the branch information below.
              </p>
            </div>
          </div>

          <form
            className="branches-form"
            onSubmit={handleSubmit}
          >
            <div className="branches-form-grid">

              <div className="branches-form-group">
                <label htmlFor="branchName">Branch Name *</label>

                <input
                  id="branchName"
                  type="text"
                  value={branchName}
                  onChange={(e) => setBranchName(e.target.value)}
                  placeholder="Enter branch name"
                  maxLength={255}
                  required
                />
              </div>

              <div className="branches-form-group">
                <label htmlFor="department">
                  Department (Optional)
                </label>

                <select
                  id="department"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                >
                  <option value="">Select Department</option>

                  {departments
                    .filter((item) => item.is_active)
                    .map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                </select>
              </div>

              <div className="branches-form-group branches-full-width">
                <label htmlFor="address">Address *</label>

                <textarea
                  id="address"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Enter branch address"
                  rows="3"
                  required
                />
              </div>

              <div className="branches-form-group">
                <label htmlFor="city">City *</label>

                <input
                  id="city"
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Enter city"
                  maxLength={100}
                  required
                />
              </div>

              <div className="branches-form-group">
                <label htmlFor="state">State *</label>

                <input
                  id="state"
                  type="text"
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  placeholder="Enter state"
                  maxLength={100}
                  required
                />
              </div>

              <div className="branches-form-group">
                <label htmlFor="country">Country *</label>

                <input
                  id="country"
                  type="text"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  placeholder="Enter country"
                  maxLength={100}
                  required
                />
              </div>

            </div>

            <div className="branches-form-actions">
              <button
                type="submit"
                className="branches-primary-btn"
                disabled={saving}
              >
                {saving
                  ? "Saving..."
                  : editingId !== null
                  ? "Update Branch"
                  : "Add Branch"}
              </button>

              {editingId !== null && (
                <button
                  type="button"
                  className="branches-secondary-btn"
                  onClick={resetForm}
                >
                  Cancel Edit
                </button>
              )}
            </div>
          </form>
        </section>

        {/* Branch List */}
        <section className="branches-section">
          <div className="branches-section-heading">
            <div>
              <h2>All Branches</h2>
              <p>View and manage your registered branches.</p>
            </div>

            <span className="branches-count">
              {filteredBranches.length} branches
            </span>
          </div>

          {/* Search and Filters */}
          <div className="branches-filter-bar">
            <div className="branches-search-group">
              <label htmlFor="searchBranches">
                Search Branches
              </label>

              <input
                id="searchBranches"
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search name, city or state"
              />
            </div>

            <div className="branches-status-group">
              <label htmlFor="filterBranchStatus">
                Filter by Status
              </label>

              <select
                id="filterBranchStatus"
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
              >
                <option value="all">All Statuses</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>

          {/* Table */}
          {loading ? (
            <div className="branches-empty">
              Loading branches...
            </div>
          ) : filteredBranches.length === 0 ? (
            <div className="branches-empty">
              No branches found.
            </div>
          ) : (
            <div className="branches-table-wrapper">
              <table className="branches-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Branch Name</th>
                    <th>Department</th>
                    <th>City</th>
                    <th>State</th>
                    <th>Country</th>
                    <th>Address</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredBranches.map((item) => (
                    <tr key={item.id}>
                      <td>{item.id}</td>
                      <td className="branches-name-cell">
                        {item.branch_name}
                      </td>
                      <td>{getDepartmentName(item.department)}</td>
                      <td>{item.city}</td>
                      <td>{item.state}</td>
                      <td>{item.country}</td>
                      <td>{item.address}</td>

                      <td>
                        <span
                          className={
                            item.is_active
                              ? "branches-status active"
                              : "branches-status inactive"
                          }
                        >
                          {item.is_active ? "Active" : "Inactive"}
                        </span>
                      </td>

                      <td>
                        <div className="branches-table-actions">
                          <button
                            type="button"
                            className="branches-edit-btn"
                            onClick={() => handleEdit(item)}
                          >
                            Edit
                          </button>

                          <button
                            type="button"
                            className={
                              item.is_active
                                ? "branches-deactivate-btn"
                                : "branches-activate-btn"
                            }
                            onClick={() => handleStatusChange(item)}
                          >
                            {item.is_active ? "Deactivate" : "Activate"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Footer */}
        <div className="branches-footer">
          Showing {filteredBranches.length} of {branches.length} branches
        </div>

      </div>
    </MainLayout>
  );
}

export default Branches;