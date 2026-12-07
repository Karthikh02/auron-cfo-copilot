import { useEffect, useState } from "react";
import Sidebar from "./Sidebar";
import Header from "./Header";
import { getCurrentUserProfile } from "../../features/auth/AuthService";

function MainLayout({ children, user: propUser, onLogout }) {
  const [resolvedUser, setResolvedUser] = useState(() => {
    if (propUser) return propUser;
    try {
      const cached = localStorage.getItem("user");
      return cached ? JSON.parse(cached) : null;
    } catch (_) {
      return null;
    }
  });

  useEffect(() => {
    if (propUser) {
      setResolvedUser(propUser);
    }
  }, [propUser]);

  useEffect(() => {
    let active = true;

    const hasOrgData =
      Array.isArray(resolvedUser?.organizations) &&
      resolvedUser.organizations.length > 0;

    if (!hasOrgData) {
      getCurrentUserProfile()
        .then((profile) => {
          if (active && profile) {
            setResolvedUser(profile);
          }
        })
        .catch(() => {});
    }

    return () => {
      active = false;
    };
  }, [resolvedUser?.organizations]);

  return (
    <div className="app-shell">
      <Sidebar user={resolvedUser} />

      <div className="app-workspace">
        <Header user={resolvedUser} onLogout={onLogout} />

        <main className="app-main-content">
          {children}
        </main>
      </div>
    </div>
  );
}

export default MainLayout;