
import { NavLink } from "react-router-dom";

function Sidebar({ user }) {
  return (
    <aside>
      <h2>CFO Copilot</h2>

      <ul>
        <li>
          <NavLink to="/dashboard" state={{ user }}>
            Overview
          </NavLink>
        </li>

        <li>
          <NavLink to="/organization-profile" state={{ user }}>
            Organization Profile
          </NavLink>
        </li>

        <li>
          <NavLink to="/financial-settings" state={{ user }}>
            Financial Settings
          </NavLink>
        </li>

        <li>
          <NavLink to="/branches" state={{ user }}>
            Branches
          </NavLink>
        </li>
        <li>
          <NavLink to="/departments" state={{ user }}>
            Departments
          </NavLink>
        <li>
  <NavLink to="/employees" state={{ user }}>
    Employees
  </NavLink>
</li>
          <NavLink
            to="/invite-employees"
            state={{ user }}>
            Invite Employees
          </NavLink>
        </li>
        <li>
          <NavLink to="/transactions" state={{ user }}>
            Transactions
          </NavLink>
        </li>
        <li>
          <NavLink to="/categories" state={{ user }}>
            Categories
          </NavLink>
        </li>
        <li>Cash Accounts</li>
        <li>Bank Accounts</li>
        <li>Reports</li>
      </ul>
    </aside>
  );
}

export default Sidebar;
