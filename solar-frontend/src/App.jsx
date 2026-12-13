import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./auth.jsx";
import { FlashProvider } from "./flash.jsx";
import Layout from "./components/Layout.jsx";
import { Loading } from "./components/Ui.jsx";
import Landing from "./pages/Landing.jsx";
import Login from "./pages/Login.jsx";
import Register from "./pages/Register.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import Customers from "./pages/Customers.jsx";
import AddCustomer from "./pages/AddCustomer.jsx";
import RecordReading from "./pages/RecordReading.jsx";
import Bills from "./pages/Bills.jsx";
import Payments from "./pages/Payments.jsx";
import Reports from "./pages/Reports.jsx";
import Forecast from "./pages/Forecast.jsx";
import Usage from "./pages/Usage.jsx";
import MakePayment from "./pages/MakePayment.jsx";
import Profile from "./pages/Profile.jsx";
import Enquiries from "./pages/Enquiries.jsx";  

/** Only logged-in users get the layout; staff = true limits a page to administrators. */
function Protected({ staff = false, children }) {
  const { user, loading } = useAuth();
  if (loading) return <Loading />;
  if (!user) return <Navigate to="/login" replace />;
  if (staff && !user.is_staff) return <Navigate to="/dashboard" replace />;
  return children;
}

function Shell() {
  const { user, loading } = useAuth();
  if (loading) return <Loading />;
  if (!user) return <Navigate to="/login" replace />;
  return <Layout />;
}

export default function App() {
  return (
    <FlashProvider>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        <Route element={<Shell />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/profile" element={<Profile />} />

          {/* customer pages */}
          <Route path="/usage" element={<Usage />} />
          <Route path="/my-bills" element={<Bills />} />
          <Route path="/pay" element={<MakePayment />} />

          {/* administrator pages */}
          <Route path="/customers" element={<Protected staff><Customers /></Protected>} />
          <Route path="/customers/add" element={<Protected staff><AddCustomer /></Protected>} />
          <Route path="/readings/new" element={<Protected staff><RecordReading /></Protected>} />
          <Route path="/bills" element={<Protected staff><Bills /></Protected>} />
          <Route path="/payments" element={<Payments />} />
          <Route path="/forecast" element={<Protected staff><Forecast /></Protected>} />
          <Route path="/reports" element={<Protected staff><Reports /></Protected>} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
        <Route path="/enquiries" element={<Protected staff><Enquiries /></Protected>} />
      </Routes>
    </FlashProvider>
  );
}