
import { useLocation, useNavigate } from "react-router-dom";
import { useEffect } from "react";
import MainLayout from "../../components/layout/MainLayout";

function OrganizationProfile() {
  const location = useLocation();
  const navigate = useNavigate();

  const user = location.state?.user;

  useEffect(() => {
    if (!user) {
      navigate("/", { replace: true });
    }
  }, [user, navigate]);

  if (!user) {
    return null;
  }

  const organization = user.organizations?.[0];

  return (
    <MainLayout
      user={user}
      onLogout={() => navigate("/", { replace: true })}
    >
      <h1>Organization Profile</h1>

      <h2>Company Information</h2>

      <p>Company Name: {organization?.organization_name}</p>

      <p>Organization ID: {organization?.organization_id}</p>

      <h2>Owner Information</h2>

      <p>Owner Name: {user.full_name}</p>

      <p>Owner Email: {user.email}</p>

      <p>Account Role: {organization?.role}</p>
    </MainLayout>
  );
}

export default OrganizationProfile;
