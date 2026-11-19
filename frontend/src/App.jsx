
import { BrowserRouter, Routes, Route } from "react-router-dom";

import Login from "./features/auth/Login";
import Register from "./features/auth/Register";
import BusinessOwnerDashboard from "./features/dashboard/BusinessOwnerDashboard";
import OrganizationProfile from "./features/dashboard/OrganizationProfile";
import FinancialSettings from "./features/dashboard/FinancialSettings";
import Transactions from "./features/dashboard/Transactions";
import Categories from "./features/dashboard/Categories";
import Branches from "./features/dashboard/Branches";
import Departments from "./features/dashboard/Departments";
import InviteEmployees from "./features/dashboard/InviteEmployees";
import Employees from "./features/dashboard/Employees";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Login />} />

        <Route path="/register" element={<Register />} />

        <Route
          path="/dashboard"
          element={<BusinessOwnerDashboard />}
        />

        <Route
          path="/organization-profile"
          element={<OrganizationProfile />}
        />

        <Route
          path="/financial-settings"
          element={<FinancialSettings />}
        />

        <Route
          path="/transactions"
          element={<Transactions />}
        />
        <Route
          path="/categories"
          element={<Categories />}
        />

        <Route path="/branches" element={<Branches />} />

        <Route path="/departments" element={<Departments />} />
        <Route
          path="/invite-employees"
          element={<InviteEmployees />}
        />

        <Route
          path="/employees"
          element={<Employees />}
        />

      </Routes>
    </BrowserRouter>
  );
}

export default App;
