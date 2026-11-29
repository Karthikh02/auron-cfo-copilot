
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import MainLayout from "../../components/layout/MainLayout";
import { apiRequest } from "../auth/AuthService";

function FinancialImports() {
  const location = useLocation();
  const navigate = useNavigate();

  const user = location.state?.user;
  const organization = user?.organizations?.[0];
  const organizationId = organization?.organization_id;

  const [selectedFile, setSelectedFile] = useState(null);
  const [imports, setImports] = useState([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [previewRows, setPreviewRows] = useState([]);
  const [historySearch, setHistorySearch] = useState("");
  const [connections, setConnections] = useState([]);

  useEffect(() => {
    if (!user) {
      navigate("/", { replace: true });
    }
  }, [user, navigate]);

  const fetchImports = async () => {
    setLoading(true);
    setError("");

    try {
      const data = await apiRequest("/imports/list/");

      setImports(
        Array.isArray(data) ? data : data?.results || []
      );
    } catch (err) {
      setError(err.message || "Failed to load import history.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      fetchImports();
    }
  }, [user]);

  const handleFileChange = (event) => {
    setError("");
    setSuccess("");

    const file = event.target.files?.[0];

    if (!file) {
      setSelectedFile(null);
      setPreviewRows([]);
      return;
    }

    const extension = file.name.split(".").pop().toLowerCase();

    if (!["csv", "xlsx"].includes(extension)) {
      setError("Only CSV and XLSX files are allowed.");
      event.target.value = "";
      setSelectedFile(null);
      setPreviewRows([]);
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setError("File size must not exceed 10 MB.");
      event.target.value = "";
      setSelectedFile(null);
      setPreviewRows([]);
      return;
    }

    setSelectedFile(file);
    setPreviewRows([]);

    // Provide a small client-side preview for CSV files. XLSX parsing and
    // authoritative validation are performed by the backend import service.
    if (extension === "csv") {
      const reader = new FileReader();
      reader.onload = () => {
        const lines = String(reader.result || "").split(/\r?\n/).filter(Boolean).slice(0, 11);
        setPreviewRows(lines.map((line) => line.split(",").map((value) => value.replace(/^"|"$/g, ""))));
      };
      reader.onerror = () => setError("Could not preview this CSV file.");
      reader.readAsText(file);
    }
  };

  const handleUpload = async (event) => {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (!organizationId) {
      setError("Organization information is not available.");
      return;
    }

    if (!selectedFile) {
      setError("Please select a CSV or XLSX file.");
      return;
    }

    const extension = selectedFile.name.split(".").pop().toLowerCase();

    const formData = new FormData();
    formData.append("organization", organizationId);
    formData.append("file", selectedFile);
    formData.append("file_type", extension);

    setUploading(true);

    try {
      const response = await apiRequest("/imports/upload/", {
        method: "POST",
        body: formData,
      });

      setSuccess(
        response.message || "Financial file uploaded successfully."
      );

      setSelectedFile(null);
      setPreviewRows([]);

      const fileInput = document.getElementById("financial-import-file");
      if (fileInput) {
        fileInput.value = "";
      }

      await fetchImports();
    } catch (err) {
      setError(err.message || "File upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const getStatusClass = (status) => {
    switch (status?.toLowerCase()) {
      case "completed":
        return "import-status completed";
      case "failed":
        return "import-status failed";
      case "processing":
        return "import-status processing";
      default:
        return "import-status uploaded";
    }
  };

  const formatDate = (dateValue) => {
    if (!dateValue) return "-";

    return new Date(dateValue).toLocaleString();
  };

  if (!user) return null;

  return (
    <MainLayout
      user={user}
      onLogout={() => navigate("/", { replace: true })}
    >
      <div className="financial-imports-page">
        <div className="financial-page-header">
          <div>
            <span className="dashboard-eyebrow">
              FINANCIAL MANAGEMENT
            </span>

            <h1>Financial Imports</h1>

            <p>
              Upload CSV and Excel files to import your financial
              transactions.
            </p>
          </div>

          <button
            type="button"
            className="financial-refresh-btn"
            onClick={fetchImports}
            disabled={loading}
          >
            {loading ? "Refreshing..." : "↻ Refresh"}
          </button>
        </div>

        <div className="financial-summary-grid">
          <div className="financial-summary-card">
            <span>Total Imports</span>
            <h2>{imports.length}</h2>
          </div>

          <div className="financial-summary-card">
            <span>Completed</span>
            <h2>
              {imports.filter((item) => item.status === "completed").length}
            </h2>
          </div>

          <div className="financial-summary-card">
            <span>Failed</span>
            <h2>
              {imports.filter((item) => item.status === "failed").length}
            </h2>
          </div>
        </div>

        <section className="financial-section">
          <h2>Upload Financial File</h2>

          <p>
            Select a CSV or XLSX file. Maximum file size: 10 MB.
          </p>

          <form onSubmit={handleUpload}>
            <div className="import-upload-box">
              <label htmlFor="financial-import-file">
                Select CSV or Excel File
              </label>

              <input
                id="financial-import-file"
                type="file"
                accept=".csv,.xlsx"
                onChange={handleFileChange}
                disabled={uploading}
              />

              {selectedFile && (
                <p className="import-selected-file">
                  Selected: {selectedFile.name}
                </p>
              )}
            </div>

            <div className="import-column-info">
              <strong>Required columns</strong>
              <p>
                transaction_date, description, amount,
                transaction_type, currency, financial_account_id
              </p>

              <strong>Optional columns</strong>
              <p>
                branch_id, category_id, reference_number
              </p>
            </div>

            {previewRows.length > 0 && (
            <div className="financial-section import-preview-section">
              <h3>CSV preview · first 10 rows</h3>
              <div className="financial-table-wrapper">
                <table className="financial-table">
                  <tbody>
                    {previewRows.map((row, rowIndex) => (
                      <tr key={rowIndex}>
                        {row.map((cell, cellIndex) => rowIndex === 0 ? <th key={cellIndex}>{cell}</th> : <td key={cellIndex}>{cell}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <small>Preview only. Server validation, duplicate detection and account ownership checks happen during import processing.</small>
            </div>
          )}

          <button
              type="submit"
              className="financial-primary-btn"
              disabled={uploading || !selectedFile}
            >
              {uploading ? "Uploading..." : "Upload Financial File"}
            </button>
          </form>

          {error && (
            <p className="import-message import-error">
              {error}
            </p>
          )}

          {success && (
            <p className="import-message import-success">
              {success}
            </p>
          )}
        </section>

        <section className="financial-section">
          <div className="import-history-header">
            <div>
              <h2>Import History</h2>
              <p>Review your previously uploaded financial files.</p>
            </div>

            <button
              type="button"
              className="financial-refresh-btn"
              onClick={fetchImports}
              disabled={loading}
            >
              Refresh History
            </button>
          </div>

          <input
            className="import-history-search"
            type="search"
            placeholder="Search import file names or statuses..."
            value={historySearch}
            onChange={(event) => setHistorySearch(event.target.value)}
          />

          {loading ? (
            <p>Loading import history...</p>
          ) : imports.filter((item) => `${item.file || ""} ${item.status || ""}`.toLowerCase().includes(historySearch.toLowerCase())).length === 0 ? (
            <p>No financial imports found.</p>
          ) : (
            <div className="financial-table-wrapper">
              <table className="financial-table">
                <thead>
                  <tr>
                    <th>File</th>
                    <th>Type</th>
                    <th>Status</th>
                    <th>Total Rows</th>
                    <th>Successful</th>
                    <th>Failed</th>
                    <th>Uploaded At</th>
                  </tr>
                </thead>

                <tbody>
                  {imports.filter((item) => `${item.file || ""} ${item.status || ""}`.toLowerCase().includes(historySearch.toLowerCase())).map((item) => (
                    <tr key={item.id}>
                      <td>
                        {item.file
                          ? item.file.split("/").pop()
                          : "Financial file"}
                      </td>

                      <td>{item.file_type?.toUpperCase() || "-"}</td>

                      <td>
                        <span className={getStatusClass(item.status)}>
                          {item.status || "Uploaded"}
                        </span>
                      </td>

                      <td>{item.total_rows ?? 0}</td>
                      <td>{item.successful_rows ?? 0}</td>
                      <td>{item.failed_rows ?? 0}</td>

                      <td>{formatDate(item.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {imports.some((item) => item.error_message) && (
            <div className="import-errors-list">
              <h3>Import Error Details</h3>

              {imports
                .filter((item) => item.error_message)
                .map((item) => (
                  <div key={item.id} className="import-error-item">
                    <strong>
                      {item.file
                        ? item.file.split("/").pop()
                        : `Import #${item.id}`}
                    </strong>

                    <p>{item.error_message}</p>
                  </div>
                ))}
            </div>
          )}
        </section>

        <section className="imports-card" style={{ marginTop: "1.5rem" }}>
          <h2>Provider Integrations & Manual Sync</h2>
          <p className="imports-subtitle">Manage approved accounting, invoice, CRM, and bank feed connectors.</p>
          <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginBottom: "1rem" }}>
            <button type="button" className="btn-secondary" onClick={async () => { try { const d = await apiRequest(`/imports/connections/?organization_id=${organizationId || 2}`); setConnections(Array.isArray(d.connections) ? d.connections : (Array.isArray(d) ? d : [])); } catch (e) { setError(e.message || "Failed to load connections"); } }}>Refresh Connections</button>
            <button type="button" className="btn-primary" onClick={async () => { try { await apiRequest("/imports/connections/", { method: "POST", body: JSON.stringify({ organization_id: organizationId || 2, provider_type: "accounting", provider_name: "zoho_books", display_label: "Zoho Books", credential_ref: "vault://zoho/token" }) }); const d = await apiRequest(`/imports/connections/?organization_id=${organizationId || 2}`); setConnections(Array.isArray(d.connections) ? d.connections : (Array.isArray(d) ? d : [])); setSuccess("Connection created."); } catch (e) { setError(e.message || "Failed to create connection"); } }}>+ Add Zoho Books Connector</button>
          </div>
          {connections.length > 0 && (
            <div className="table-responsive">
              <table className="imports-table">
                <thead><tr><th>Provider</th><th>Type</th><th>Approval</th><th>Last Synced</th><th>Action</th></tr></thead>
                <tbody>
                  {connections.map((c) => (
                    <tr key={c.id}>
                      <td>{c.display_label || c.provider_name}</td>
                      <td>{c.provider_type}</td>
                      <td>{c.approval_status}</td>
                      <td>{c.last_synced_at ? formatDate(c.last_synced_at) : "Never"}</td>
                      <td><button type="button" className="btn-secondary" onClick={async () => { try { const r = await apiRequest(`/imports/connections/${c.id}/sync/`, { method: "POST", body: JSON.stringify({ records: [] }) }); setSuccess(`Sync ${r.status}: ${r.records_ingested ?? 0} record(s).`); } catch (e) { setError(e.message || "Sync blocked or failed"); } }}>Sync Now</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </MainLayout>
  );
}

export default FinancialImports;
