
import Sidebar from "./Sidebar";
import Header from "./Header";

function MainLayout({ children, user, onLogout }) {
  return (
    <div className="app-shell">
      <Sidebar user={user} />

      <div className="app-workspace">
        <Header user={user} onLogout={onLogout} />

        <main className="app-main-content">
          {children}
        </main>
      </div>
    </div>
  );
}

export default MainLayout;
