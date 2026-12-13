import { api } from "../api.js";
import { useLoad } from "../hooks.js";
import { ErrorBox, Loading } from "../components/Ui.jsx";
import AdminDashboard from "./AdminDashboard.jsx";
import CustomerDashboard from "./CustomerDashboard.jsx";

/** Loads /api/v1/dashboard/ and shows the admin or customer version. */
export default function Dashboard() {
  const { data, loading, error } = useLoad(() => api.dashboard(), []);
  if (loading) return <Loading />;
  if (error) return <ErrorBox text={error} />;
  return data.role === "admin" ? <AdminDashboard d={data} /> : <CustomerDashboard d={data} />;
}