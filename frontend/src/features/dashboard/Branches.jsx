
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import MainLayout from "../../components/layout/MainLayout";
import { apiRequest } from "../auth/AuthService";

function Branches() {
  const location = useLocation();
  const navigate = useNavigate();

  const user = location.state?.user;

  // Get logged-in user's organization
  const organizationId =
    user?.organizations?.[0]?.organization_id;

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

  // Convert API response into an array
  const getList = (data) => {
    return Array.isArray(data) ? data : data.results || [];
  };

  // =====================================
  // FETCH BRANCHES
  // =====================================

  const fetchBranches = async () => {
    try {
      const data = await apiRequest(
        "/organizations/branches/"
      );

      const branchList = getList(data);

      const organizationBranches = branchList.filter(
        (item) => {
          const itemOrganizationId =
            typeof item.organization === "object"
              ? item.organization?.id
              : item.organization;

          return (
            String(itemOrganizationId) ===
            String(organizationId)
          );
        }
      );

      setBranches(organizationBranches);
    } catch (err) {
      setError(err.message || "Failed to load branches.");
    }
  };

  // =====================================
  // FETCH DEPARTMENTS
  // =====================================

  const fetchDepartments = async () => {
    try {
      const data = await apiRequest(
        "/organizations/departments/"
      );

      const departmentList = getList(data);

      const organizationDepartments = departmentList.filter(
        (item) => {
          const itemOrganizationId =
            typeof item.organization === "object"
              ? item.organization?.id
              : item.organization;

          return (
            String(itemOrganizationId) ===
            String(organizationId)
          );
        }
      );

      setDepartments(organizationDepartments);
    } catch (err) {
      setError(err.message || "Failed to load departments.");
    }
  };

  // =====================================
  // LOAD PAGE DATA
  // =====================================

  const loadPageData = async () => {
    if (!organizationId) {
      setError("Organization information is not available.");
      return;
    }

    setLoading(true);
    setError("");

    await Promise.all([
      fetchBranches(),
      fetchDepartments(),
    ]);

    setLoading(false);
  };

  useEffect(() => {
    if (!user) {
      navigate("/", { replace: true });
      return;
    }

    loadPageData();
  }, [user, organizationId, navigate]);

  // =====================================
  // RESET FORM
  // =====================================

  const resetForm = () => {
    setEditingId(null);
    setBranchName("");
    setDepartment("");
    setAddress("");
    setCity("");
    setState("");
    setCountry("");
  };

  // =====================================
  // EDIT BRANCH
  // =====================================

  const handleEdit = (item) => {
    setEditingId(item.id);
    setBranchName(item.branch_name);

    setDepartment(
      item.department ? String(item.department) : ""
    );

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

  // =====================================
  // ADD / UPDATE BRANCH
  // =====================================

  const handleSubmit = async (e) => {
    e.preventDefault();

    setError("");
    setSuccess("");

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

    if (!organizationId) {
      setError("Organization information is not available.");
      return;
    }

    const payload = {
      organization: organizationId,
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
        // Update existing branch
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
        // Create new branch
        await apiRequest("/organizations/branches/", {
          method: "POST",
          body: JSON.stringify(payload),
        });

        setSuccess("Branch created successfully.");
      }

      resetForm();
      await fetchBranches();
    } catch (err) {
      setError(err.message || "Failed to save branch.");
    } finally {
      setSaving(false);
    }
  };

  // =====================================
  // ACTIVATE / DEACTIVATE BRANCH
  // =====================================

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

      await fetchBranches();
    } catch (err) {
      setError(err.message || "Failed to update branch status.");
    }
  };

  // =====================================
  // FILTER BRANCHES
  // =====================================

  const filteredBranches = branches.filter((item) => {
    const matchesSearch =
      item.branch_name
        ?.toLowerCase()
        .includes(searchTerm.toLowerCase()) ||
      item.city
        ?.toLowerCase()
        .includes(searchTerm.toLowerCase()) ||
      item.state
        ?.toLowerCase()
        .includes(searchTerm.toLowerCase());

    const matchesStatus =
      filterStatus === "all" ||
      (filterStatus === "active" && item.is_active) ||
      (filterStatus === "inactive" && !item.is_active);

    return matchesSearch && matchesStatus;
  });

  // =====================================
  // DEPARTMENT NAME
  // =====================================

  const getDepartmentName = (departmentId) => {
    const selectedDepartment = departments.find(
      (item) => String(item.id) === String(departmentId)
    );

    return selectedDepartment?.name || "-";
  };

  if (!user) {
    return null;
  }

  return (
    <MainLayout
      user={user}
      onLogout={() => navigate("/", { replace: true })}
    >
      <div>
        <h1>Branches Management</h1>

        <p>
          Manage your organization's branches and their details.
        </p>

        <button
          type="button"
          onClick={loadPageData}
          disabled={loading}
        >
          {loading ? "Refreshing..." : "Refresh Branches"}
        </button>

        <hr />

        {/* ERROR AND SUCCESS MESSAGES */}

        {error && (
          <p style={{ color: "red" }}>
            {error}
          </p>
        )}

        {success && (
          <p style={{ color: "green" }}>
            {success}
          </p>
        )}

        {/* ADD / EDIT BRANCH FORM */}

        <h2>
          {editingId !== null
            ? "Edit Branch"
            : "Add New Branch"}
        </h2>

        <form onSubmit={handleSubmit}>
          <div>
            <label htmlFor="branchName">
              Branch Name
            </label>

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

          <div>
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

          <div>
            <label htmlFor="address">
              Address
            </label>

            <textarea
              id="address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Enter branch address"
              rows="3"
              required
            />
          </div>

          <div>
            <label htmlFor="city">
              City
            </label>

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

          <div>
            <label htmlFor="state">
              State
            </label>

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

          <div>
            <label htmlFor="country">
              Country
            </label>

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

          <br />

          <button type="submit" disabled={saving}>
            {saving
              ? "Saving..."
              : editingId !== null
              ? "Update Branch"
              : "Add Branch"}
          </button>

          {editingId !== null && (
            <button
              type="button"
              onClick={resetForm}
            >
              Cancel Edit
            </button>
          )}
        </form>

        <hr />

        {/* BRANCH LIST */}

        <h2>All Branches</h2>

        <div>
          <label htmlFor="searchBranches">
            Search Branches
          </label>

          <input
            id="searchBranches"
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search branch name, city or state"
          />
        </div>

        <div>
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

        {loading ? (
          <p>Loading branches...</p>
        ) : filteredBranches.length === 0 ? (
          <p>No branches found.</p>
        ) : (
          <table>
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

                  <td>{item.branch_name}</td>

                  <td>
                    {getDepartmentName(item.department)}
                  </td>

                  <td>{item.city}</td>

                  <td>{item.state}</td>

                  <td>{item.country}</td>

                  <td>{item.address}</td>

                  <td>
                    {item.is_active ? "Active" : "Inactive"}
                  </td>

                  <td>
                    <button
                      type="button"
                      onClick={() => handleEdit(item)}
                    >
                      Edit
                    </button>

                    <button
                      type="button"
                      onClick={() => handleStatusChange(item)}
                    >
                      {item.is_active
                        ? "Deactivate"
                        : "Activate"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <hr />

        <p>
          Total Branches: {filteredBranches.length}
        </p>
      </div>
    </MainLayout>
  );
}

export default Branches;
