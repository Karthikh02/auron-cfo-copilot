
import Sidebar from "./Sidebar";
import Header from "./Header";

function MainLayout({ children, user, onLogout }) {
  return (
    <div>
      <Sidebar user={user} />

      <div>
        <Header user={user} onLogout={onLogout} />

        <main>
          {children}
        </main>
      </div>
    </div>
  );
}

export default MainLayout;
