function Header({ user, onLogout }) {
  return (
    <header>
      <h2>Auron CFO Copilot</h2>

      <p>Welcome, {user?.full_name || "User"}</p>

      <button onClick={onLogout}>Logout</button>
    </header>
  );
}

export default Header;