const iconPaths = {
  accounts: ["M3 9h18L12 3 3 9Z", "M5 10v9", "M10 10v9", "M14 10v9", "M19 10v9", "M3 20h18"],
  balances: ["M4 7.5h15a2 2 0 0 1 2 2V19H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h13", "M3 9h18", "M16 14h2"],
  departments: ["M3 21h18", "M5 21V5l7-3 7 3v16", "M9 9h.01", "M15 9h.01", "M9 13h.01", "M15 13h.01", "M10 21v-4h4v4"],
  categories: ["M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z", "M3 10h18"],
  revenue: ["M3 17l6-6 4 4 8-9", "M15 6h6v6"],
  expenses: ["M3 7l6 6 4-4 8 9", "M15 18h6v-6"],
  profile: ["M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2", "M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z"],
  settings: ["M4 21v-7", "M4 10V3", "M12 21v-9", "M12 8V3", "M20 21v-5", "M20 12V3", "M2 14h4", "M10 8h4", "M18 16h4"],
  transactions: ["M6 3h12v18l-3-2-3 2-3-2-3 2V3Z", "M9 8h6", "M9 12h6", "M9 16h3"],
  folder: ["M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z", "M3 10h18"],
  security: ["M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z", "m9 12 2 2 4-4"],
  pending: ["M12 8v4l3 2", "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"],
  add: ["M12 5v14", "M5 12h14"],
  info: ["M12 11v5", "M12 8h.01", "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"],
  menu: ["M4 6h16", "M4 12h16", "M4 18h16"],
  close: ["m18 6-12 12", "m6 6 12 12"],
  sun: ["M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z", "M12 2v2", "M12 20v2", "m4.93 4.93 1.42 1.42", "m17.65 17.65 1.42 1.42", "M2 12h2", "M20 12h2", "m6.35 17.65-1.42 1.42", "m19.07 4.93-1.42 1.42"],
  moon: ["M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13Z"],
};

export default function FinanceIcon({ name, className = "" }) {
  const paths = iconPaths[name] || iconPaths.transactions;

  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {paths.map((path, index) => (
        <path d={path} key={`${name}-${index}`} />
      ))}
    </svg>
  );
}
