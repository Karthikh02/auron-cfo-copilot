
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useLocation,
} from "react-router-dom";

import { useEffect, useState } from "react";

import { apiRequest } from "./features/auth/AuthService";

// Authentication pages
import Login from "./features/auth/Login";
import Register from "./features/auth/Register";
import LandingPage from "./features/landing/LandingPage";
import AcceptInvitation from "./features/auth/AcceptInvitation";
import DemoAccountSetup from "./features/auth/DemoAccountSetup";

// Dashboard pages
import BusinessOwnerDashboard from "./features/dashboard/BusinessOwnerDashboard";
import RoleBasedDashboard from "./features/dashboard/RoleBasedDashboard.jsx";

// Organization modules
import OrganizationProfile from "./features/dashboard/OrganizationProfile";
import FinancialSettings from "./features/dashboard/FinancialSettings";
import Transactions from "./features/dashboard/Transactions";
import Categories from "./features/dashboard/Categories";
import Branches from "./features/dashboard/Branches";
import Departments from "./features/dashboard/Departments";
import InviteEmployees from "./features/dashboard/InviteEmployees";
import Employees from "./features/dashboard/Employees";
import FinancialImports from "./features/dashboard/FinancialImports";
import FinanceModule from "./features/dashboard/FinanceModule";
import SuperAdminDashboard from "./features/dashboard/SuperAdminDashboard.jsx";

// Authentication protection
function RequireAuth({ children }) {
  const location = useLocation();

  const [user, setUser] = useState(
    location.state?.user || null
  );

  const [loading, setLoading] = useState(
    !location.state?.user
  );

  useEffect(() => {
    if (location.state?.user) {
      setUser(location.state.user);
      setLoading(false);
      return;
    }

    let isMounted = true;

    const getProfile = async () => {
      try {
        const data = await apiRequest("/accounts/profile/");

        if (isMounted) {
          setUser(data);
        }
      } catch (err) {
        console.error("Session restoration failed:", err);

        if (isMounted) {
          setUser(null);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    getProfile();

    return () => {
      isMounted = false;
    };
  }, [location.state?.user]);

  if (loading) {
    return <p>Checking your login session...</p>;
  }

  if (!user) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: location }}
      />
    );
  }

  if (!location.state?.user) {
    return (
      <Navigate
        to={location.pathname}
        replace
        state={{
          ...location.state,
          user,
        }}
      />
    );
  }

  return children;
}

// Permission protection
function RequirePermission({ permission, children }) {
  const location = useLocation();
  const user = location.state?.user;

  const permissions =
    user?.organizations?.[0]?.permissions || [];

  if (!permissions.includes(permission)) {
    return (
      <Navigate
        to="/dashboard"
        replace
        state={{ user }}
      />
    );
  }

  return children;
}

// Super Admin protection
function RequirePlatformAdmin({ children }) {
  const location = useLocation();
  const user = location.state?.user;

  if (!user?.is_superuser) {
    return (
      <Navigate
        to="/dashboard"
        replace
        state={{ user }}
      />
    );
  }

  return children;
}

// Role-based dashboard selection
function DashboardByRole() {
  const location = useLocation();
  const user = location.state?.user;

  if (user?.is_superuser) {
    return (
      <Navigate
        to="/admin"
        replace
        state={{ user }}
      />
    );
  }

  const role =
    user?.organizations?.[0]?.role?.toLowerCase();

  if (role === "business owner") {
    return <BusinessOwnerDashboard />;
  }

  return <RoleBasedDashboard />;
}

// Main application
function App() {
  return (
    <BrowserRouter>
      <Routes>

        {/* Public routes */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/about" element={<LandingPage />} />
        <Route path="/features" element={<LandingPage />} />
        <Route path="/how-it-works" element={<LandingPage />} />
        <Route path="/pricing" element={<LandingPage />} />
        <Route path="/demo-request" element={<LandingPage />} />
        <Route path="/faq" element={<LandingPage />} />

        <Route path="/login" element={<Login />} />

        {/* Paid subscription registration */}
        <Route path="/register" element={<Register />} />

        {/* Employee Invitation Acceptance */}
        <Route
          path="/accept-invitation/:token"
          element={<AcceptInvitation />}
        />

        <Route
          path="/demo-setup/:token"
          element={<DemoAccountSetup />}
        />

        {/* Dashboard */}
        <Route
          path="/dashboard"
          element={
            <RequireAuth>
              <DashboardByRole />
            </RequireAuth>
          }
        />

        {/* Organization Profile */}
        <Route
          path="/organization-profile"
          element={
            <RequireAuth>
              <OrganizationProfile />
            </RequireAuth>
          }
        />

        {/* Financial Settings */}
        <Route
          path="/financial-settings"
          element={
            <RequireAuth>
              <FinancialSettings />
            </RequireAuth>
          }
        />

        {/* Super Admin */}
        <Route
          path="/admin"
          element={
            <RequireAuth>
              <RequirePlatformAdmin>
                <SuperAdminDashboard />
              </RequirePlatformAdmin>
            </RequireAuth>
          }
        />

        {/* Transactions */}
        <Route
          path="/transactions"
          element={
            <RequireAuth>
              <RequirePermission permission="transactions.view_transaction">
                <Transactions />
              </RequirePermission>
            </RequireAuth>
          }
        />

        {/* Categories */}
        <Route
          path="/categories"
          element={
            <RequireAuth>
              <RequirePermission permission="organizations.view_transactioncategory">
                <Categories />
              </RequirePermission>
            </RequireAuth>
          }
        />

        {/* Financial Imports */}
        <Route
          path="/financial-imports"
          element={
            <RequireAuth>
              <RequirePermission permission="imports.view_financialimport">
                <FinancialImports />
              </RequirePermission>
            </RequireAuth>
          }
        />

        {/* Branches */}
        <Route
          path="/branches"
          element={
            <RequireAuth>
              <Branches />
            </RequireAuth>
          }
        />

        {/* Departments */}
        <Route
          path="/departments"
          element={
            <RequireAuth>
              <Departments />
            </RequireAuth>
          }
        />

        {/* Invite Employees */}
        <Route
          path="/invite-employees"
          element={
            <RequireAuth>
              <InviteEmployees />
            </RequireAuth>
          }
        />

        {/* Employees */}
        <Route
          path="/employees"
          element={
            <RequireAuth>
              <Employees />
            </RequireAuth>
          }
        />

        {/* Finance Modules */}
        {[
          "/financial-overview",
          "/bank-accounts",
          "/revenue",
          "/expenses",
          "/receivables",
          "/payables",
          "/payroll",
          "/cash-forecast",
          "/budgets",
          "/financial-health",
          "/simulator",
          "/ai-assistant",
          "/alerts",
          "/reports",
          "/subscription",
          "/onboarding",
          "/audit-logs",
          "/import-preview",
        ].map((path) => (
          <Route
            key={path}
            path={path}
            element={
              <RequireAuth>
                <FinanceModule />
              </RequireAuth>
            }
          />
        ))}

        {/* Unknown routes */}
        <Route
          path="*"
          element={<Navigate to="/" replace />}
        />

      </Routes>
    </BrowserRouter>
  );
}

export default App;
