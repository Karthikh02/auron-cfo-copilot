import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiRequest } from "../auth/AuthService";
import "./SuperAdminDashboard.css";

function formatCellValue(val) {
  if (val === null || val === undefined || val === "") return "—";
  if (typeof val === "boolean") return val ? "Yes" : "No";
  if (typeof val === "string" && /^\d{4}-\d{2}-\d{2}T/.test(val)) {
    const d = new Date(val);
    return Number.isNaN(d.getTime()) ? val : d.toLocaleString();
  }
  return String(val);
}

function formatFormValue(field, value) {
  if (value === null || value === undefined) return "";
  if (field.type === "datetime" && value) {
    const date = new Date(value);
    if (!Number.isNaN(date.getTime())) {
      date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
      return date.toISOString().slice(0, 16);
    }
  }
  return value;
}

function SuperAdminDashboard() {
  const navigate = useNavigate();
  const [catalog, setCatalog] = useState([]);
  const [selectedModelKey, setSelectedModelKey] = useState("organizations.demorequest");
  const [records, setRecords] = useState([]);
  const [count, setCount] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [loadingRecords, setLoadingRecords] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Modal state for Create / Edit
  const [modalMode, setModalMode] = useState(null); // "create" | "edit" | null
  const [editingRecord, setEditingRecord] = useState(null);
  const [formValues, setFormValues] = useState({});
  const [saving, setSaving] = useState(false);
  const [demoApproval, setDemoApproval] = useState(null);
  const [demoApprovalAction, setDemoApprovalAction] = useState("approve");
  const [demoOrganization, setDemoOrganization] = useState({});
  const [approvingDemo, setApprovingDemo] = useState(false);

  const fetchCatalog = useCallback(async () => {
    try {
      const data = await apiRequest("/accounts/superadmin/models/");
      const models = Array.isArray(data?.models) ? data.models : [];
      setCatalog(models);
      setError("");
      setSelectedModelKey((currentKey) =>
        models.some((model) => model.key === currentKey)
          ? currentKey
          : models[0]?.key || ""
      );
    } catch (err) {
      setError(err?.message || "Unable to load Super Admin model catalog.");
    } finally {
      setLoadingCatalog(false);
    }
  }, []);

  const activeModel = useMemo(
    () => catalog.find((m) => m.key === selectedModelKey) || null,
    [catalog, selectedModelKey]
  );

  const groupedCatalog = useMemo(() => {
    const groups = {};
    for (const item of catalog) {
      if (!groups[item.app]) groups[item.app] = [];
      groups[item.app].push(item);
    }
    return Object.entries(groups);
  }, [catalog]);

  const fetchRecords = useCallback(async () => {
    if (!selectedModelKey) return;
    setLoadingRecords(true);
    try {
      const params = new URLSearchParams({ page: String(page), page_size: "20" });
      if (debouncedSearch.trim()) params.set("search", debouncedSearch.trim());
      if (statusFilter) params.set("status", statusFilter);

      const data = await apiRequest(
        `/accounts/superadmin/models/${encodeURIComponent(selectedModelKey)}/records/?${params.toString()}`
      );
      setError("");
      setRecords(Array.isArray(data?.results) ? data.results : []);
      setCount(data?.count || 0);
      setTotalPages(data?.total_pages || 1);
    } catch (err) {
      setError(err?.message || "Unable to load model records.");
      setRecords([]);
      setCount(0);
      setTotalPages(1);
    } finally {
      setLoadingRecords(false);
    }
  }, [selectedModelKey, page, debouncedSearch, statusFilter]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      fetchCatalog();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchCatalog]);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search), 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      fetchRecords();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchRecords]);

  const selectModel = (key) => {
    setSelectedModelKey(key);
    setPage(1);
    setSearch("");
    setDebouncedSearch("");
    setStatusFilter("");
    setNotice("");
  };

  const openCreateModal = () => {
    if (!activeModel) return;
    const initial = {};
    for (const f of activeModel.editable_fields) {
      if (f.type === "boolean") initial[f.name] = true;
      else if (f.choices?.length) initial[f.name] = f.choices[0].value;
      else initial[f.name] = "";
    }
    setFormValues(initial);
    setEditingRecord(null);
    setModalMode("create");
  };

  const openEditModal = (row) => {
    if (!activeModel) return;
    const initial = {};
    for (const f of activeModel.editable_fields) {
      if (f.type === "fk") {
        initial[f.name] = row[`${f.name}_id`] ?? "";
      } else if (f.type === "boolean") {
        initial[f.name] = Boolean(row[f.name]);
      } else {
        initial[f.name] = formatFormValue(f, row[f.name]);
      }
    }
    setFormValues(initial);
    setEditingRecord(row);
    setModalMode("edit");
  };

  const handleSaveRecord = async (e) => {
    e.preventDefault();
    if (!activeModel) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      if (modalMode === "create") {
        await apiRequest(
          `/accounts/superadmin/models/${encodeURIComponent(activeModel.key)}/records/`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(formValues),
          }
        );
        setNotice(`Created new ${activeModel.label} record.`);
      } else if (modalMode === "edit" && editingRecord) {
        await apiRequest(
          `/accounts/superadmin/models/${encodeURIComponent(activeModel.key)}/records/${encodeURIComponent(editingRecord.id)}/`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(formValues),
          }
        );
        setNotice(`Updated ${activeModel.label} #${editingRecord.id}.`);
      }
      setModalMode(null);
      await Promise.all([fetchRecords(), fetchCatalog()]);
    } catch (err) {
      setError(err?.message || "Failed to save record.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteRecord = async (row) => {
    if (!activeModel) return;
    if (!window.confirm(`Delete ${activeModel.label} #${row.id} (${row.__str__})?`)) {
      return;
    }
    try {
      setError("");
      await apiRequest(
        `/accounts/superadmin/models/${encodeURIComponent(activeModel.key)}/records/${encodeURIComponent(row.id)}/`,
        { method: "DELETE" }
      );
      setNotice(`Deleted ${activeModel.label} #${row.id}.`);
      await Promise.all([fetchRecords(), fetchCatalog()]);
    } catch (err) {
      setError(err?.message || "Failed to delete record.");
    }
  };

  const openDemoApproval = (row, action) => {
    setDemoApproval(row);
    setDemoApprovalAction(action);
    setDemoOrganization({
      business_type: row.business_type || "",
      industry: "",
      country: "",
      base_currency: "",
      financial_year_start: "",
      timezone: "Asia/Kolkata",
      employee_count: 0,
    });
    setError("");
    setNotice("");
  };

  const handleQuickApproval = async (row, decision) => {
    if (!activeModel) return;
    if (activeModel.key === "organizations.demorequest" && decision === "approve") {
      openDemoApproval(row, "approve");
      return;
    }
    const actionLabel = decision === "resend_setup"
      ? "resend the setup link for"
      : `${decision} "${row.__str__}"`;
    if (!window.confirm(`Are you sure you want to ${actionLabel}?`)) return;

    let rejectionReason = "";
    if (decision === "reject") {
      rejectionReason = window.prompt("Please enter a reason for rejection:") || "";
      if (!rejectionReason.trim()) {
        setError("A rejection reason is required.");
        return;
      }
    }
    try {
      setError("");
      setNotice("");
      if (activeModel.key === "organizations.demorequest") {
        const action = decision === "resend_setup" ? "resend_setup" : decision;
        const res = await apiRequest(`/organizations/demo-requests/${row.id}/approval/`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action, rejection_reason: rejectionReason }),
        });
        setNotice(res?.message || "Demo request updated.");
      } else if (activeModel.key === "organizations.organization") {
        const action = decision === "approve" ? "approve" : "reject";
        const res = await apiRequest(`/organizations/${row.id}/approval/`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action, rejection_reason: rejectionReason }),
        });
        setNotice(res?.message || `Organization #${row.id} ${action === "approve" ? "approved" : "rejected"}.`);
      }
      await Promise.all([fetchRecords(), fetchCatalog()]);
    } catch (err) {
      setError(err?.message || `Unable to ${decision} record.`);
    }
  };

  const handleDemoApproval = async (event) => {
    event.preventDefault();
    if (!demoApproval) return;
    setApprovingDemo(true);
    setError("");
    setNotice("");
    try {
      const response = await apiRequest(
        `/organizations/demo-requests/${demoApproval.id}/approval/`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: demoApprovalAction,
            organization: demoOrganization,
          }),
        }
      );
      setNotice(response?.message || "Demo workspace provisioned and setup email sent.");
      setDemoApproval(null);
      await Promise.all([fetchRecords(), fetchCatalog()]);
    } catch (err) {
      setError(err?.message || "Unable to provision the demo workspace.");
    } finally {
      setApprovingDemo(false);
    }
  };

  const handleResendRegistrationEmail = async (row) => {
    if (!window.confirm(`Resend the registration link to ${row.customer_email}?`)) {
      return;
    }
    try {
      setError("");
      setNotice("");
      const response = await apiRequest(
        `/ai/billing/purchases/${encodeURIComponent(row.id)}/resend-registration/`,
        { method: "POST" }
      );
      setNotice(response?.message || "Registration link sent.");
      await Promise.all([fetchRecords(), fetchCatalog()]);
    } catch (err) {
      setError(err?.message || "Unable to resend the registration link.");
    }
  };

  const handleLogout = async () => {
    try {
      await apiRequest("/accounts/logout/", { method: "POST" });
    } catch (err) {
      setError(err?.message || "Unable to log out.");
      return;
    }
    navigate("/login", { replace: true });
  };

  const pendingOrgs =
    catalog.find((m) => m.key === "organizations.organization")?.pending_count ?? 0;
  const pendingDemos =
    catalog.find((m) => m.key === "organizations.demorequest")?.pending_count ?? 0;

  return (
    <div className="super-admin-layout">
      <aside className="admin-sidebar" style={{ width: "280px", overflowY: "auto" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "18px" }}>
          <h2 style={{ margin: 0 }}>Auron Admin</h2>
          <button
            type="button"
            onClick={handleLogout}
            style={{
              background: "rgba(255,255,255,0.12)",
              color: "#fff",
              border: "none",
              borderRadius: "6px",
              padding: "5px 10px",
              fontSize: "12px",
              cursor: "pointer",
            }}
          >
            Logout
          </button>
        </div>

        {loadingCatalog ? (
          <p style={{ fontSize: "13px", opacity: 0.75 }}>Loading models...</p>
        ) : (
          groupedCatalog.map(([groupName, items]) => (
            <div key={groupName} style={{ marginBottom: "18px" }}>
              <div
                style={{
                  fontSize: "11px",
                  textTransform: "uppercase",
                  letterSpacing: "0.08em",
                  color: "#94a3b8",
                  fontWeight: 700,
                  marginBottom: "6px",
                }}
              >
                {groupName}
              </div>
              <div className="sidebar-menu" style={{ display: "grid", gap: "4px" }}>
                {items.map((m) => (
                  <p
                    key={m.key}
                    className={m.key === selectedModelKey ? "active" : ""}
                    onClick={() => selectModel(m.key)}
                    style={{
                      cursor: "pointer",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      margin: 0,
                      padding: "8px 10px",
                      borderRadius: "8px",
                      fontSize: "13px",
                    }}
                  >
                    <span>{m.label}</span>
                    <span
                      style={{
                        fontSize: "11px",
                        padding: "1px 7px",
                        borderRadius: "999px",
                        background: m.pending_count > 0 ? "#ef4444" : "rgba(255,255,255,0.14)",
                        color: "#fff",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {m.pending_count !== null && m.pending_count !== undefined
                        ? `${m.count} total · ${m.pending_count} pending`
                        : m.count}
                    </span>
                  </p>
                ))}
              </div>
            </div>
          ))
        )}
      </aside>

      <main className="admin-main">
        <header className="admin-header">
          <div>
            <h2>{activeModel ? activeModel.label : "Super Admin Console"}</h2>
            <p>
              Full platform administration &middot; {catalog.length} models &middot;{" "}
              {pendingOrgs} pending orgs &middot; {pendingDemos} pending demo requests
            </p>
          </div>

          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            {activeModel?.allow_create && (
              <button
                type="button"
                className="approve-btn"
                onClick={openCreateModal}
                style={{ padding: "8px 14px", borderRadius: "8px" }}
              >
                + Add {activeModel.label}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                fetchCatalog();
                fetchRecords();
              }}
            >
              Refresh
            </button>
          </div>
        </header>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
            gap: "12px",
            marginBottom: "16px",
          }}
        >
          <div
            onClick={() => selectModel("organizations.organization")}
            style={{
              cursor: "pointer",
              padding: "14px",
              borderRadius: "10px",
              background: "#fff",
              border: "1px solid #e2e8f0",
            }}
          >
            <div style={{ fontSize: "12px", color: "#64748b" }}>Pending Organizations</div>
            <div style={{ fontSize: "22px", fontWeight: 800, color: pendingOrgs ? "#dc2626" : "#0f172a" }}>
              {pendingOrgs}
            </div>
          </div>
          <div
            onClick={() => selectModel("organizations.demorequest")}
            style={{
              cursor: "pointer",
              padding: "14px",
              borderRadius: "10px",
              background: "#fff",
              border: "1px solid #e2e8f0",
            }}
          >
            <div style={{ fontSize: "12px", color: "#64748b" }}>Demo Requests</div>
            <div style={{ fontSize: "22px", fontWeight: 800 }}>
              {catalog.find((m) => m.key === "organizations.demorequest")?.count ?? 0}
            </div>
            <div style={{ fontSize: "11px", color: pendingDemos ? "#dc2626" : "#64748b" }}>
              {pendingDemos} pending approval
            </div>
          </div>
          <div
            onClick={() => selectModel("organizations.demoaccountsetup")}
            style={{
              cursor: "pointer",
              padding: "14px",
              borderRadius: "10px",
              background: "#fff",
              border: "1px solid #e2e8f0",
            }}
          >
            <div style={{ fontSize: "12px", color: "#64748b" }}>Demo Workspaces</div>
            <div style={{ fontSize: "22px", fontWeight: 800 }}>
              {catalog.find((m) => m.key === "organizations.demoaccountsetup")?.count ?? 0}
            </div>
          </div>
          <div
            onClick={() => selectModel("accounts.role")}
            style={{
              cursor: "pointer",
              padding: "14px",
              borderRadius: "10px",
              background: "#fff",
              border: "1px solid #e2e8f0",
            }}
          >
            <div style={{ fontSize: "12px", color: "#64748b" }}>Roles</div>
            <div style={{ fontSize: "22px", fontWeight: 800 }}>
              {catalog.find((m) => m.key === "accounts.role")?.count ?? 0}
            </div>
          </div>
          <div
            onClick={() => selectModel("organizations.organizationsubscription")}
            style={{
              cursor: "pointer",
              padding: "14px",
              borderRadius: "10px",
              background: "#fff",
              border: "1px solid #e2e8f0",
            }}
          >
            <div style={{ fontSize: "12px", color: "#64748b" }}>Subscriptions</div>
            <div style={{ fontSize: "22px", fontWeight: 800 }}>
              {catalog.find((m) => m.key === "organizations.organizationsubscription")?.count ?? 0}
            </div>
          </div>
          <div
            onClick={() => selectModel("accounts.user")}
            style={{
              cursor: "pointer",
              padding: "14px",
              borderRadius: "10px",
              background: "#fff",
              border: "1px solid #e2e8f0",
            }}
          >
            <div style={{ fontSize: "12px", color: "#64748b" }}>Total Users</div>
            <div style={{ fontSize: "22px", fontWeight: 800 }}>
              {catalog.find((m) => m.key === "accounts.user")?.count ?? 0}
            </div>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            style={{
              padding: "10px 14px",
              borderRadius: "8px",
              background: "#fef2f2",
              border: "1px solid #fecaca",
              color: "#b91c1c",
              marginBottom: "12px",
              fontSize: "13px",
            }}
          >
            {error}
          </div>
        )}

        {notice && (
          <div
            role="status"
            style={{
              padding: "10px 14px",
              borderRadius: "8px",
              background: "#f0fdf4",
              border: "1px solid #bbf7d0",
              color: "#166534",
              marginBottom: "12px",
              fontSize: "13px",
            }}
          >
            {notice}
          </div>
        )}

        <section className="organization-card">
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "12px",
              flexWrap: "wrap",
              marginBottom: "14px",
            }}
          >
            <div style={{ display: "flex", gap: "10px", flex: "1 1 320px", flexWrap: "wrap" }}>
              <input
                type="search"
                placeholder={`Search ${activeModel?.label || "records"}...`}
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                style={{
                  padding: "8px 12px",
                  borderRadius: "8px",
                  border: "1px solid #cbd5e1",
                  minWidth: "240px",
                  flex: "1 1 240px",
                }}
              />
              {activeModel?.status_field && (
                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setPage(1);
                  }}
                  style={{
                    padding: "8px 12px",
                    borderRadius: "8px",
                    border: "1px solid #cbd5e1",
                  }}
                >
                  <option value="">All statuses</option>
                  {(activeModel.status_choices || []).map((choice) => (
                    <option key={choice.value} value={choice.value}>
                      {choice.label}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <span style={{ fontSize: "13px", color: "#64748b" }}>
              {count} record{count === 1 ? "" : "s"} &middot; Page {page} of {totalPages}
            </span>
          </div>

          {loadingRecords ? (
            <p>Loading records...</p>
          ) : activeModel?.key === "organizations.demorequest" ? (
            records.length > 0 ? (
              <div className="demo-request-grid">
                {records.map((row) => (
                  <article className="demo-request-card" key={row.id}>
                    <div className="demo-request-card-heading">
                      <div>
                        <h3>{formatCellValue(row.company_name)}</h3>
                        <p>{formatCellValue(row.full_name)}</p>
                      </div>
                      <span className={`status-badge ${row.status || ""}`}>
                        {formatCellValue(row.status)}
                      </span>
                    </div>

                    <a className="demo-request-email" href={`mailto:${row.business_email}`}>
                      {formatCellValue(row.business_email)}
                    </a>

                    <div className="demo-request-details">
                      <div>
                        <span>Phone</span>
                        <strong>{formatCellValue(row.phone_number)}</strong>
                      </div>
                      <div>
                        <span>Business type</span>
                        <strong>{formatCellValue(row.business_type)}</strong>
                      </div>
                      <div>
                        <span>Team size</span>
                        <strong>{formatCellValue(row.team_size)}</strong>
                      </div>
                      <div>
                        <span>Workspace setup</span>
                        <strong>{formatCellValue(row.account_setup_status)}</strong>
                      </div>
                    </div>

                    <div className="demo-request-focus">
                      <span>Requested focus</span>
                      <p>{formatCellValue(row.primary_focus)}</p>
                    </div>
                    {row.notes && (
                      <div className="demo-request-notes">
                        <span>Additional notes</span>
                        <p>{row.notes}</p>
                      </div>
                    )}
                    <div className="demo-request-submitted">
                      Submitted {formatCellValue(row.created_at)}
                    </div>

                    <div className="demo-request-actions">
                      <div className="demo-request-login-help">
                        {row.account_setup_status === "Access activated"
                          ? `Login with ${row.business_email} and the password you created; a verification code is also sent by email.`
                          : row.status === "approved"
                          ? "Login is unavailable until the workspace is provisioned and its setup link is completed."
                          : "Login becomes available after approval, workspace setup, and password creation."}
                      </div>
                      {row.status === "pending" && (
                        <>
                          <button
                            type="button"
                            className="approve-btn"
                            onClick={() => handleQuickApproval(row, "approve")}
                          >
                            Approve &amp; create workspace
                          </button>
                          <button
                            type="button"
                            className="reject-btn"
                            onClick={() => handleQuickApproval(row, "reject")}
                          >
                            Reject
                          </button>
                        </>
                      )}
                      {row.status === "approved" &&
                        row.account_setup_status === "Not provisioned" && (
                          <button
                            type="button"
                            className="approve-btn"
                            onClick={() => openDemoApproval(row, "provision")}
                          >
                            Provision workspace
                          </button>
                        )}
                      {row.status === "approved" &&
                        ["Setup sent", "Setup expired"].includes(row.account_setup_status) && (
                          <button
                            type="button"
                            onClick={() => handleQuickApproval(row, "resend_setup")}
                          >
                            Resend setup link
                          </button>
                        )}
                      <button
                        type="button"
                        onClick={() => openEditModal(row)}
                        className="demo-request-edit"
                      >
                        Edit request
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="demo-request-empty">
                <h3>No demo requests found</h3>
                <p>Requests submitted from the public Demo Request page will appear here.</p>
              </div>
            )
          ) : records.length > 0 ? (
            <div className="record-card-grid">
              {records.map((row) => {
                const statusField = activeModel?.status_field;
                const currentStatus = statusField ? row[statusField] : null;
                const fields = activeModel?.list_display || [];
                const titleField = fields.find((field) =>
                  ["name", "company_name", "full_name", "username", "title", "organization", "user"].includes(field)
                ) || fields.find((field) => field !== "id" && field !== statusField);
                const detailFields = fields.filter(
                  (field) => field !== "id" && field !== titleField && field !== statusField
                );

                return (
                  <article className="record-card" key={row.id}>
                    <div className="record-card-heading">
                      <div>
                        <h3>{formatCellValue(row[titleField])}</h3>
                        <p>{activeModel?.label} #{row.id}</p>
                      </div>
                      {statusField && (
                        <span className={`status-badge ${currentStatus || ""}`}>
                          {formatCellValue(currentStatus)}
                        </span>
                      )}
                    </div>

                    <dl className="record-card-fields">
                      {detailFields.map((field) => (
                        <div className="record-card-field" key={field}>
                          <dt>{field.replace(/_/g, " ")}</dt>
                          <dd>{formatCellValue(row[field])}</dd>
                        </div>
                      ))}
                    </dl>

                    <div className="record-card-actions">
                      {activeModel?.approval_enabled && currentStatus === "pending" && (
                        <>
                          <button
                            type="button"
                            className="approve-btn"
                            onClick={() => handleQuickApproval(row, "approve")}
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            className="reject-btn"
                            onClick={() => handleQuickApproval(row, "reject")}
                          >
                            Reject
                          </button>
                        </>
                      )}
                      {activeModel?.key === "ai_assistant.subscriptionpurchase" &&
                        row.payment_status === "paid" &&
                        !row.organisation && (
                          <button
                            type="button"
                            className="approve-btn"
                            onClick={() => handleResendRegistrationEmail(row)}
                          >
                            Resend registration link
                          </button>
                        )}
                      {activeModel?.editable_fields?.length > 0 && (
                        <button
                          type="button"
                          className="demo-request-edit"
                          onClick={() => openEditModal(row)}
                        >
                          Edit
                        </button>
                      )}
                      {activeModel?.allow_delete && (
                        <button
                          type="button"
                          className="reject-btn"
                          onClick={() => handleDeleteRecord(row)}
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="demo-request-empty">
              <h3>No {activeModel?.label?.toLowerCase() || "records"} found</h3>
              <p>Try changing the search text or status filter.</p>
            </div>
          )}

          {totalPages > 1 && (
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px", marginTop: "14px" }}>
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
              </button>
            </div>
          )}
        </section>
      </main>

      {demoApproval && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="demo-workspace-title"
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.55)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
            zIndex: 1000,
          }}
        >
          <div
            style={{
              width: "100%",
              maxWidth: "600px",
              maxHeight: "90vh",
              overflowY: "auto",
              background: "#fff",
              borderRadius: "14px",
              padding: "22px",
              boxShadow: "0 20px 50px rgba(15,23,42,0.25)",
            }}
          >
            <h3 id="demo-workspace-title" style={{ marginTop: 0 }}>
              {demoApprovalAction === "provision"
                ? `Provision workspace for ${demoApproval.company_name}`
                : `Approve demo for ${demoApproval.company_name}`}
            </h3>
            <p style={{ color: "#475569", fontSize: "13px", lineHeight: 1.5 }}>
              This creates an approved 30-day free workspace. The requester will
              receive a one-time password setup link; no password is emailed.
            </p>
            {error && (
              <div role="alert" style={{ color: "#b91c1c", marginBottom: "12px" }}>
                {error}
              </div>
            )}
            <form onSubmit={handleDemoApproval} style={{ display: "grid", gap: "12px" }}>
              {[
                { name: "business_type", label: "Business type", type: "text" },
                { name: "industry", label: "Industry", type: "text" },
                { name: "country", label: "Country", type: "text" },
                { name: "base_currency", label: "Base currency (e.g. INR)", type: "text" },
                { name: "financial_year_start", label: "Financial year start", type: "date" },
                { name: "timezone", label: "Timezone (IANA, e.g. Asia/Kolkata)", type: "text" },
                { name: "employee_count", label: "Employee count", type: "number", required: false },
              ].map((field) => (
                <label key={field.name} style={{ display: "grid", gap: "5px", fontSize: "13px", fontWeight: 600 }}>
                  {field.label}
                  <input
                    type={field.type}
                    value={demoOrganization[field.name] ?? ""}
                    required={field.required !== false}
                    min={field.type === "number" ? 0 : undefined}
                    onChange={(event) =>
                      setDemoOrganization((current) => ({
                        ...current,
                        [field.name]: event.target.value,
                      }))
                    }
                    style={{ padding: "9px 10px", borderRadius: "8px", border: "1px solid #cbd5e1" }}
                  />
                </label>
              ))}
              <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px", marginTop: "8px" }}>
                <button
                  type="button"
                  disabled={approvingDemo}
                  onClick={() => setDemoApproval(null)}
                >
                  Cancel
                </button>
                <button type="submit" className="approve-btn" disabled={approvingDemo}>
                  {approvingDemo
                    ? "Provisioning..."
                    : demoApprovalAction === "provision"
                    ? "Create Workspace & Send Setup Link"
                    : "Approve & Send Setup Link"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {modalMode && activeModel && (
        <div
          role="dialog"
          aria-modal="true"
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.55)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
            zIndex: 1000,
          }}
        >
          <div
            style={{
              width: "100%",
              maxWidth: "520px",
              maxHeight: "88vh",
              overflowY: "auto",
              background: "#fff",
              borderRadius: "14px",
              padding: "22px",
              boxShadow: "0 20px 50px rgba(15,23,42,0.25)",
            }}
          >
            <h3 style={{ marginTop: 0 }}>
              {modalMode === "create"
                ? `Add ${activeModel.label}`
                : `Edit ${activeModel.label} #${editingRecord?.id}`}
            </h3>
            <form onSubmit={handleSaveRecord} style={{ display: "grid", gap: "12px" }}>
              {activeModel.editable_fields.map((field) => (
                <div key={field.name}>
                  <label style={{ display: "block", fontSize: "13px", fontWeight: 600, marginBottom: "4px" }}>
                    {field.label}
                  </label>
                  {field.type === "boolean" ? (
                    <input
                      type="checkbox"
                      checked={Boolean(formValues[field.name])}
                      onChange={(e) =>
                        setFormValues((prev) => ({ ...prev, [field.name]: e.target.checked }))
                      }
                    />
                  ) : field.choices ? (
                    <select
                      value={formValues[field.name] ?? ""}
                      onChange={(e) =>
                        setFormValues((prev) => ({ ...prev, [field.name]: e.target.value }))
                      }
                      style={{ width: "100%", padding: "8px 10px", borderRadius: "8px", border: "1px solid #cbd5e1" }}
                    >
                      {field.choices.map((c) => (
                        <option key={c.value} value={c.value}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  ) : field.type === "textarea" ? (
                    <textarea
                      rows={3}
                      value={formValues[field.name] ?? ""}
                      onChange={(e) =>
                        setFormValues((prev) => ({ ...prev, [field.name]: e.target.value }))
                      }
                      style={{ width: "100%", padding: "8px 10px", borderRadius: "8px", border: "1px solid #cbd5e1" }}
                    />
                  ) : (
                    <input
                      type={
                        field.type === "integer" || field.type === "decimal" || field.type === "fk"
                          ? "number"
                          : field.type === "email"
                          ? "email"
                          : field.type === "date"
                          ? "date"
                          : field.type === "datetime"
                          ? "datetime-local"
                          : "text"
                      }
                      step={field.type === "decimal" ? "0.01" : undefined}
                      value={formValues[field.name] ?? ""}
                      required={field.required}
                      maxLength={field.max_length || undefined}
                      onChange={(e) =>
                        setFormValues((prev) => ({ ...prev, [field.name]: e.target.value }))
                      }
                      style={{ width: "100%", padding: "8px 10px", borderRadius: "8px", border: "1px solid #cbd5e1" }}
                    />
                  )}
                </div>
              ))}

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px", marginTop: "8px" }}>
                <button
                  type="button"
                  onClick={() => setModalMode(null)}
                  style={{ padding: "8px 14px", borderRadius: "8px", border: "1px solid #cbd5e1", background: "#fff" }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="approve-btn"
                  disabled={saving}
                  style={{ padding: "8px 16px", borderRadius: "8px" }}
                >
                  {saving ? "Saving..." : "Save"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default SuperAdminDashboard;
