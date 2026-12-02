import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { apiRequest } from "../auth/AuthService";

const getRows = (data) =>
  Array.isArray(data) ? data : data?.results || data?.departments || [];

function OnboardingActionModal({ task, user, onClose, onSaved }) {
  const location = useLocation();
  const navigate = useNavigate();
  const organization = user?.organizations?.[0];
  const organizationId =
    organization?.organization_id ||
    organization?.id ||
    organization?.organization?.id ||
    user?.organization_id ||
    user?.organization?.id;

  const [values, setValues] = useState(() => ({
    name: organization?.name || organization?.organization_name || "",
    businessType: organization?.business_type || "",
    industry: organization?.industry || "",
    country: organization?.country || "",
    currency: organization?.base_currency || "INR",
    financialYearStart: organization?.financial_year_start?.slice(0, 10) || "",
    timezone: organization?.timezone || "",
    reportFrequency: "monthly",
    reportFormat: "pdf",
    financeContact: organization?.finance_contact || "",
    payrollFrequency: "monthly",
    customerPaymentTerms: "30",
    supplierPaymentTerms: "15",
    email: "",
    roleId: "4",
    departmentId: "",
    departmentName: "",
    departmentDescription: "",
    branchName: "",
    branchDepartment: "",
    address: "",
    city: "",
    state: "",
    branchCountry: organization?.country || "",
    accountName: "",
    accountType: "bank",
    bankName: "",
    accountNumberLast4: "",
    accountCurrency: organization?.base_currency || "INR",
    financialAccount: "",
    openingAmount: "",
    openingDate: new Date().toISOString().slice(0, 10),
    revenueCategory: "",
    expenseCategory: "",
  }));
  const [file, setFile] = useState(null);
  const [accounts, setAccounts] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [optionsLoading, setOptionsLoading] = useState(
    ["employees", "branches_departments", "opening_balances"].includes(task.key)
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;

    const loadOptions = async () => {
      try {
        if (["employees", "branches_departments"].includes(task.key)) {
          const data = await apiRequest("/organizations/departments/");
          if (active) setDepartments(getRows(data));
        }

        if (task.key === "opening_balances") {
          const [bankData, cashData] = await Promise.all([
            apiRequest("/organizations/bank-accounts/"),
            apiRequest("/organizations/cash-accounts/"),
          ]);
          if (active) {
            setAccounts([...getRows(bankData), ...getRows(cashData)]);
          }
        }
      } catch (err) {
        if (active) setError(err.message || "Unable to load required options.");
      } finally {
        if (active) setOptionsLoading(false);
      }
    };

    if (optionsLoading) loadOptions();
    return () => {
      active = false;
    };
  }, [task.key, optionsLoading]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !saving) onClose();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [saving, onClose]);

  const updateValue = (event) => {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
  };

  const refreshAfterSave = async (message) => {
    const updatedProgress = await onSaved();
    const updatedItem = updatedProgress?.checklist?.find(
      (item) => item.key === task.key
    );

    if (updatedItem?.completed) {
      onClose();
      return;
    }

    setSuccess(
      updatedProgress
        ? `${message} The checklist still has another required step.`
        : `${message} Progress could not be refreshed; please try again.`
    );
  };

  const saveSettings = async (payload) => {
    try {
      return await apiRequest("/organizations/financial-settings/", {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
    } catch (err) {
      if (err.message !== "Financial settings not found.") throw err;
      return apiRequest("/organizations/financial-settings/", {
        method: "POST",
        body: JSON.stringify(payload),
      });
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!organizationId) {
      setError("Organization ID is not available.");
      return;
    }

    setSaving(true);
    try {
      let successMessage = "Information saved.";

      switch (task.key) {
        case "organization_details":
          await apiRequest("/organizations/profile/", {
            method: "PATCH",
            body: JSON.stringify({
              name: values.name.trim(),
              business_type: values.businessType.trim(),
            }),
          });
          successMessage = "Organization details saved.";
          break;
        case "industry_country":
          await apiRequest("/organizations/profile/", {
            method: "PATCH",
            body: JSON.stringify({
              industry: values.industry.trim(),
              country: values.country.trim(),
            }),
          });
          successMessage = "Industry and country saved.";
          break;
        case "currency_financial_year":
          await apiRequest("/organizations/profile/", {
            method: "PATCH",
            body: JSON.stringify({
              base_currency: values.currency.trim(),
              financial_year_start: values.financialYearStart,
            }),
          });
          successMessage = "Currency and financial year saved.";
          break;
        case "timezone_reporting":
          await apiRequest("/organizations/profile/", {
            method: "PATCH",
            body: JSON.stringify({ timezone: values.timezone.trim() }),
          });
          await saveSettings({
            report_frequency: values.reportFrequency,
            report_format: values.reportFormat,
          });
          successMessage = "Time zone and reporting preferences saved.";
          break;
        case "employees":
          await apiRequest(
            `/accounts/organizations/${organizationId}/invitations/`,
            {
              method: "POST",
              body: JSON.stringify({
                email: values.email.trim().toLowerCase(),
                role_id: Number(values.roleId),
                department_id: values.departmentId
                  ? Number(values.departmentId)
                  : null,
              }),
            }
          );
          setValues((current) => ({ ...current, email: "" }));
          successMessage =
            "Invitation sent. The employee must accept it before onboarding can count them.";
          break;
        case "organization_logo": {
          if (!file) throw new Error("Please select a logo first.");
          if (!["image/png", "image/jpeg"].includes(file.type)) {
            throw new Error("Please select a PNG or JPG image.");
          }
          if (file.size > 5 * 1024 * 1024) {
            throw new Error("Logo size must not exceed 5 MB.");
          }
          const formData = new FormData();
          formData.append("logo", file);
          const uploaded = await apiRequest(
            `/organizations/upload-logo/?organization_id=${encodeURIComponent(
              organizationId
            )}`,
            { method: "POST", body: formData }
          );
          const updatedUser = {
            ...user,
            organizations: Array.isArray(user?.organizations)
              ? user.organizations.map((item, index) =>
                  index === 0
                    ? { ...item, logo: uploaded.logo, logo_url: uploaded.logo }
                    : item
                )
              : [],
          };
          navigate(location.pathname, {
            replace: true,
            state: { ...location.state, user: updatedUser },
          });
          successMessage = "Organization logo uploaded.";
          break;
        }
        case "admin_finance_contact":
          await apiRequest("/organizations/profile/", {
            method: "PATCH",
            body: JSON.stringify({
              finance_contact: values.financeContact.trim(),
            }),
          });
          successMessage = "Finance contact saved.";
          break;
        case "financial_accounts": {
          if (!values.accountName.trim()) {
            throw new Error("Please enter an account name.");
          }
          const accountType = values.accountType;
          const payload = {
            organization: organizationId,
            account_name: values.accountName.trim(),
            account_type: accountType,
            bank_name: accountType === "bank" ? values.bankName.trim() : "",
            account_number_last4:
              accountType === "bank" ? values.accountNumberLast4.trim() : "",
            currency: values.accountCurrency.trim(),
          };
          await apiRequest(
            accountType === "cash"
              ? "/organizations/cash-accounts/"
              : "/organizations/bank-accounts/",
            { method: "POST", body: JSON.stringify(payload) }
          );
          successMessage = "Financial account saved.";
          break;
        }
        case "opening_balances": {
          if (!values.financialAccount || values.openingAmount === "") {
            throw new Error("Choose an account and enter its opening balance.");
          }
          const account = accounts.find(
            (item) => String(item.id) === String(values.financialAccount)
          );
          if (!account) throw new Error("Select a valid financial account.");
          await apiRequest("/organizations/opening-balances/", {
            method: "POST",
            body: JSON.stringify({
              financial_account: Number(values.financialAccount),
              opening_amount: Number(values.openingAmount),
              opening_date: values.openingDate,
              currency: account.currency,
            }),
          });
          successMessage = "Opening balance saved.";
          break;
        }
        case "transaction_categories": {
          const categories = [
            { name: values.revenueCategory.trim(), category_type: "revenue" },
            { name: values.expenseCategory.trim(), category_type: "expense" },
          ].filter((item) => item.name);
          if (!categories.length) {
            throw new Error("Enter at least one revenue or expense category.");
          }

          const savedTypes = [];
          for (const category of categories) {
            try {
              await apiRequest("/organizations/categories/", {
                method: "POST",
                body: JSON.stringify({
                  ...category,
                  organization: organizationId,
                }),
              });
              savedTypes.push(category.category_type);
              setValues((current) => ({
                ...current,
                [category.category_type === "revenue"
                  ? "revenueCategory"
                  : "expenseCategory"]: "",
              }));
            } catch (err) {
              if (savedTypes.length) {
                await onSaved();
                setError(
                  `${savedTypes.join(" and ")} category saved, but the ${category.category_type} category failed: ${err.message}`
                );
                return;
              }
              throw err;
            }
          }
          successMessage = "Transaction categories saved.";
          break;
        }
        case "payroll_payment_settings":
          await saveSettings({
            payroll_frequency: values.payrollFrequency,
            customer_payment_terms: Number(values.customerPaymentTerms),
            supplier_payment_terms: Number(values.supplierPaymentTerms),
          });
          successMessage = "Payroll and payment settings saved.";
          break;
        case "financial_import": {
          if (!file) throw new Error("Please select a CSV or XLSX file.");
          const extension = file.name.split(".").pop()?.toLowerCase();
          if (!["csv", "xlsx"].includes(extension)) {
            throw new Error("Only CSV and XLSX files are allowed.");
          }
          if (file.size > 10 * 1024 * 1024) {
            throw new Error("File size must not exceed 10 MB.");
          }
          const formData = new FormData();
          formData.append("organization", organizationId);
          formData.append("file", file);
          formData.append("file_type", extension);
          await apiRequest("/imports/upload/", {
            method: "POST",
            body: formData,
          });
          successMessage =
            "File uploaded. Checklist completion depends on a successful import.";
          break;
        }
        default:
          throw new Error("This onboarding action is not available.");
      }

      setFile(null);
      await refreshAfterSave(successMessage);
    } catch (err) {
      setError(err.message || "Unable to save this onboarding item.");
    } finally {
      setSaving(false);
    }
  };

  const saveDepartment = async (event) => {
    event.preventDefault();
    if (!organizationId || !values.departmentName.trim()) {
      setError("Enter a department name.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const department = await apiRequest("/organizations/departments/", {
        method: "POST",
        body: JSON.stringify({
          organization: organizationId,
          name: values.departmentName.trim(),
          description: values.departmentDescription.trim(),
        }),
      });
      setDepartments((current) => [...current, department]);
      setValues((current) => ({
        ...current,
        departmentName: "",
        departmentDescription: "",
        branchDepartment: String(department.id),
      }));
      await refreshAfterSave("Department added.");
    } catch (err) {
      setError(err.message || "Unable to add department.");
    } finally {
      setSaving(false);
    }
  };

  const saveBranch = async (event) => {
    event.preventDefault();
    if (
      !organizationId ||
      !values.branchName.trim() ||
      !values.address.trim() ||
      !values.city.trim() ||
      !values.state.trim() ||
      !values.branchCountry.trim()
    ) {
      setError("Complete all required branch fields.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");
    try {
      await apiRequest("/organizations/branches/", {
        method: "POST",
        body: JSON.stringify({
          organization: organizationId,
          branch_name: values.branchName.trim(),
          department: values.branchDepartment
            ? Number(values.branchDepartment)
            : null,
          address: values.address.trim(),
          city: values.city.trim(),
          state: values.state.trim(),
          country: values.branchCountry.trim(),
        }),
      });
      setValues((current) => ({
        ...current,
        branchName: "",
        address: "",
        city: "",
        state: "",
      }));
      await refreshAfterSave("Branch added.");
    } catch (err) {
      setError(err.message || "Unable to add branch.");
    } finally {
      setSaving(false);
    }
  };

  const field = (name, label, type = "text", required = true, extra = {}) => (
    <label key={name}>
      {label}
      <input
        type={type}
        name={name}
        value={values[name]}
        onChange={updateValue}
        required={required}
        {...extra}
      />
    </label>
  );

  const selectField = (name, label, options, required = true) => (
    <label key={name}>
      {label}
      <select
        name={name}
        value={values[name]}
        onChange={updateValue}
        required={required}
      >
        {options.map(([value, title]) => (
          <option value={value} key={value}>
            {title}
          </option>
        ))}
      </select>
    </label>
  );

  const renderFields = () => {
    switch (task.key) {
      case "organization_details":
        return (
          <>
            {field("name", "Organization name")}
            {field("businessType", "Business type")}
          </>
        );
      case "industry_country":
        return (
          <>
            {field("industry", "Industry")}
            {field("country", "Country")}
          </>
        );
      case "currency_financial_year":
        return (
          <>
            {field("currency", "Base currency (ISO code)")}
            {field("financialYearStart", "Financial year start", "date")}
          </>
        );
      case "timezone_reporting":
        return (
          <>
            {field("timezone", "Time zone (e.g. Asia/Kolkata)")}
            {selectField("reportFrequency", "Report frequency", [
              ["weekly", "Weekly"],
              ["monthly", "Monthly"],
              ["quarterly", "Quarterly"],
            ])}
            {selectField("reportFormat", "Report format", [
              ["pdf", "PDF"],
              ["excel", "Excel"],
              ["both", "PDF and Excel"],
            ])}
          </>
        );
      case "employees":
        return (
          <>
            {field("email", "Employee email", "email")}
            {selectField("roleId", "Employee role", [
              ["2", "CFO / Finance Head"],
              ["3", "Finance Manager"],
              ["4", "Accountant"],
              ["5", "Department Manager"],
              ["6", "Auditor / Viewer"],
            ])}
            <label>
              Department (optional)
              <select
                name="departmentId"
                value={values.departmentId}
                onChange={updateValue}
              >
                <option value="">No department</option>
                {departments.map((department) => (
                  <option value={department.id} key={department.id}>
                    {department.name}
                  </option>
                ))}
              </select>
            </label>
          </>
        );
      case "organization_logo":
        return (
          <label className="fm-onboarding-file">
            Organization logo (PNG or JPG, up to 5 MB)
            <input
              type="file"
              accept="image/png,image/jpeg"
              onChange={(event) => setFile(event.target.files?.[0] || null)}
              required
            />
            {file && <small>{file.name}</small>}
          </label>
        );
      case "admin_finance_contact":
        return (
          <>
            {field("financeContact", "Finance contact email", "email")}
            <p className="fm-onboarding-help">
              The primary administrator is assigned when the organization is
              created. This form updates the finance contact.
            </p>
          </>
        );
      case "financial_accounts":
        return (
          <>
            {field("accountName", "Account name")}
            {selectField("accountType", "Account type", [
              ["bank", "Bank account"],
              ["cash", "Cash account"],
            ])}
            {values.accountType === "bank" && (
              <>
                {field("bankName", "Bank name")}
                {field("accountNumberLast4", "Last four account digits", "text", false, {
                  maxLength: 4,
                  pattern: "[0-9]{0,4}",
                })}
              </>
            )}
            {field("accountCurrency", "Currency (ISO code)")}
          </>
        );
      case "opening_balances":
        return (
          <>
            {selectField(
              "financialAccount",
              "Financial account",
              [
                ["", optionsLoading ? "Loading accounts..." : "Select an account"],
                ...accounts.map((account) => [
                  String(account.id),
                  `${account.account_name} (${account.account_type})`,
                ]),
              ]
            )}
            {field("openingAmount", "Opening amount", "number", true, {
              min: "0",
              step: "0.01",
            })}
            {field("openingDate", "Opening date", "date")}
          </>
        );
      case "transaction_categories":
        return (
          <>
            {field("revenueCategory", "Revenue category", "text", false)}
            {field("expenseCategory", "Expense category", "text", false)}
            <p className="fm-onboarding-help">
              Add one or both. The checklist completes after at least one
              active category of each type exists.
            </p>
          </>
        );
      case "payroll_payment_settings":
        return (
          <>
            {selectField("payrollFrequency", "Payroll frequency", [
              ["weekly", "Weekly"],
              ["biweekly", "Bi-weekly"],
              ["monthly", "Monthly"],
            ])}
            {field("customerPaymentTerms", "Customer payment terms (days)", "number", true, {
              min: "0",
            })}
            {field("supplierPaymentTerms", "Supplier payment terms (days)", "number", true, {
              min: "0",
            })}
          </>
        );
      case "financial_import":
        return (
          <label className="fm-onboarding-file">
            Financial data (CSV or XLSX, up to 10 MB)
            <input
              type="file"
              accept=".csv,.xlsx"
              onChange={(event) => setFile(event.target.files?.[0] || null)}
              required
            />
            {file && <small>{file.name}</small>}
          </label>
        );
      default:
        return <p className="fm-onboarding-help">No form is available for this item.</p>;
    }
  };

  const renderBranchAndDepartmentForms = () => (
    <div className="fm-onboarding-dual-form">
      <form className="fm-onboarding-form" onSubmit={saveDepartment}>
        <h3>Add a department</h3>
        {field("departmentName", "Department name")}
        {field("departmentDescription", "Description", "text", false)}
        <button className="fm-button" type="submit" disabled={saving}>
          {saving ? "Saving..." : "Save department"}
        </button>
      </form>

      <form className="fm-onboarding-form" onSubmit={saveBranch}>
        <h3>Add a branch</h3>
        {field("branchName", "Branch name")}
        <label>
          Department (optional)
          <select
            name="branchDepartment"
            value={values.branchDepartment}
            onChange={updateValue}
          >
            <option value="">No department</option>
            {departments.map((department) => (
              <option value={department.id} key={department.id}>
                {department.name}
              </option>
            ))}
          </select>
        </label>
        {field("address", "Address")}
        {field("city", "City")}
        {field("state", "State")}
        {field("branchCountry", "Country")}
        <button className="fm-button" type="submit" disabled={saving}>
          {saving ? "Saving..." : "Save branch"}
        </button>
      </form>
    </div>
  );

  return (
    <div
      className="fm-onboarding-modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) onClose();
      }}
    >
      <section
        className="fm-onboarding-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="fm-onboarding-modal-title"
      >
        <header className="fm-onboarding-modal-header">
          <div>
            <span className="fm-eyebrow">ONBOARDING TASK</span>
            <h2 id="fm-onboarding-modal-title">{task.title}</h2>
          </div>
          <button
            type="button"
            className="fm-onboarding-modal-close"
            onClick={onClose}
            disabled={saving}
            aria-label="Close onboarding form"
          >
            ×
          </button>
        </header>

        <div className="fm-onboarding-modal-body">
          {error && <p className="fm-onboarding-message error">{error}</p>}
          {success && <p className="fm-onboarding-message success">{success}</p>}

          {optionsLoading && (
            <p className="fm-onboarding-help">Loading organization options…</p>
          )}

          {task.key === "branches_departments" ? (
            renderBranchAndDepartmentForms()
          ) : (
            <form className="fm-onboarding-form" onSubmit={handleSubmit}>
              <div className="fm-onboarding-fields">{renderFields()}</div>
              {task.key === "employees" && (
                <p className="fm-onboarding-help">
                  The invitation must be accepted before the employee appears
                  as completed in the checklist.
                </p>
              )}
              {task.key === "opening_balances" && !optionsLoading && !accounts.length && (
                <p className="fm-onboarding-help">
                  Add a bank or cash account from its pending checklist item
                  before recording an opening balance.
                </p>
              )}
              <div className="fm-onboarding-actions">
                <button
                  type="button"
                  className="fm-button fm-button-secondary"
                  onClick={onClose}
                  disabled={saving}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="fm-button"
                  disabled={
                    saving ||
                    optionsLoading ||
                    (task.key === "opening_balances" && !accounts.length)
                  }
                >
                  {saving ? "Saving..." : "Save"}
                </button>
              </div>
            </form>
          )}
        </div>
      </section>
    </div>
  );
}

export default OnboardingActionModal;
