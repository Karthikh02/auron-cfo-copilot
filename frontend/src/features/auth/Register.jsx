
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { registerUser } from "./AuthService";

function Register() {

  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    name: "",
    business_type: "",
    industry: "",
    country: "",
    base_currency: "",
    financial_year_start: "",
    timezone: "Asia/Kolkata",
    employee_count: "",
    finance_contact: "",
    owner_full_name: "",
    owner_email: "",
    password: "",
  });

  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);

  // Handle input changes
  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // Handle registration form submission
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (formData.password !== confirmPassword) {
      alert("Passwords do not match!");
      return;
    }

    if (Number(formData.employee_count) < 1) {
      alert("Employee count must be at least 1.");
      return;
    }

    const userData = {
      ...formData,
      employee_count: Number(formData.employee_count),
    };

    try {
      setLoading(true);

      const data = await registerUser(userData);

      alert(
        data.message ||
        "Registration submitted successfully!"
      );

      console.log("Registration response:", data);

      // Reset form
      setFormData({
        name: "",
        business_type: "",
        industry: "",
        country: "",
        base_currency: "",
        financial_year_start: "",
        timezone: "Asia/Kolkata",
        employee_count: "",
        finance_contact: "",
        owner_full_name: "",
        owner_email: "",
        password: "",
      });

      setConfirmPassword("");

    } catch (error) {
      console.error("Registration failed:", error);
      alert(error.message || "Registration failed.");

    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card auth-card-wide">
        <span className="page-kicker">AURON CFO COPILOT</span>
        <h2>Create Your Account</h2>

      <p>
        Register your organization and create a Business Owner account.
      </p>

      <form onSubmit={handleSubmit}>

        <h3>Company Information</h3>

        <label>Company Name</label>
        <input
          type="text"
          name="name"
          placeholder="Enter company name"
          value={formData.name}
          onChange={handleChange}
          required
        />

        <label>Business Type</label>
        <input
          type="text"
          name="business_type"
          placeholder="Enter business type"
          value={formData.business_type}
          onChange={handleChange}
          required
        />

        <label>Industry</label>
        <input
          type="text"
          name="industry"
          placeholder="Enter industry"
          value={formData.industry}
          onChange={handleChange}
          required
        />

        <label>Country</label>
        <input
          type="text"
          name="country"
          placeholder="Enter country"
          value={formData.country}
          onChange={handleChange}
          required
        />

        <label>Base Currency</label>
        <input
          type="text"
          name="base_currency"
          placeholder="Example: INR"
          value={formData.base_currency}
          onChange={handleChange}
          required
        />

        <label>Financial Year Start</label>
        <input
          type="date"
          name="financial_year_start"
          value={formData.financial_year_start}
          onChange={handleChange}
          required
        />

        <label>Timezone</label>
        <input
          type="text"
          name="timezone"
          placeholder="Example: Asia/Kolkata"
          value={formData.timezone}
          onChange={handleChange}
          required
        />

        <label>Number of Employees</label>
        <input
          type="number"
          name="employee_count"
          placeholder="Enter employee count"
          value={formData.employee_count}
          onChange={handleChange}
          min="1"
          required
        />

        <label>Finance Contact</label>
        <input
          type="text"
          name="finance_contact"
          placeholder="Finance contact email or phone"
          value={formData.finance_contact}
          onChange={handleChange}
          required
        />

        <h3>Owner Information</h3>

        <label>Owner Full Name</label>
        <input
          type="text"
          name="owner_full_name"
          placeholder="Enter full name"
          value={formData.owner_full_name}
          onChange={handleChange}
          required
        />

        <label>Owner Email</label>
        <input
          type="email"
          name="owner_email"
          placeholder="Enter email address"
          value={formData.owner_email}
          onChange={handleChange}
          required
        />

        <label>Password</label>
        <input
          type="password"
          name="password"
          placeholder="Create password"
          value={formData.password}
          onChange={handleChange}
          required
        />

        <label>Confirm Password</label>
        <input
          type="password"
          placeholder="Confirm password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          required
        />

        <button type="submit" disabled={loading}>
          {loading ? "Registering..." : "Register"}
        </button>

      </form>

      <p>
        Already have an account?{" "}

        <button
          type="button"
          onClick={() => navigate("/")}
        >
          Login
        </button>
      </p>
      </div>
    </div>
  );
}

export default Register;
