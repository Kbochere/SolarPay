import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../auth.jsx";
import { Field } from "../components/Ui.jsx";

const EMPTY = {
  first_name: "", last_name: "", username: "", email: "", password: "", confirm_password: "",
  phone_number: "", address: "", meter_number: "", plan: "residential",
};

/** Customers create their own account and go straight to the dashboard. */
export default function Register() {
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/dashboard" replace />;
  const f = { form, setForm, errors };

  const submit = async (e) => {
    e.preventDefault();
    if (form.password !== form.confirm_password) {
      setErrors({ confirm_password: ["The passwords do not match."] });
      return;
    }
    setBusy(true);
    setErrors({});
    try {
      await register(form);
      navigate("/dashboard");
    } catch (err) {
      setErrors(err.data?.errors || { __all__: [err.data?.detail || "Could not create the account."] });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="hero">
      <div className="container py-5">
        <div className="row justify-content-center">
          <div className="col-sm-11 col-md-9 col-lg-7 col-xl-6">
            <div className="card"><div className="card-body p-4">
              <div className="d-flex align-items-center gap-2 mb-4">
                <img src="/images/logo.svg" alt="" width="38" height="38" className="rounded-3" />
                <span className="fw-bold fs-5">SolarPay</span>
              </div>
              <h5 className="card-title">Create your account</h5>
              <p className="text-secondary small">Register to see your usage, check your bills and pay with M-Pesa.</p>
              {errors.__all__ && <div className="alert alert-danger">{errors.__all__[0]}</div>}
              <form onSubmit={submit}>
                <div className="row">
                  <div className="col-md-6"><Field label="First name" name="first_name" {...f} required /></div>
                  <div className="col-md-6"><Field label="Last name" name="last_name" {...f} /></div>
                  <div className="col-md-6"><Field label="Username" name="username" {...f} required /></div>
                  <div className="col-md-6"><Field label="Email" name="email" type="email" {...f} /></div>
                  <div className="col-md-6"><Field label="Password" name="password" type="password" help="At least 6 characters" {...f} required /></div>
                  <div className="col-md-6"><Field label="Confirm password" name="confirm_password" type="password" {...f} required /></div>
                  <div className="col-md-6"><Field label="Phone number" name="phone_number" placeholder="07XXXXXXXX" {...f} required /></div>
                  <div className="col-md-6"><Field label="Meter number" name="meter_number" {...f} required /></div>
                  <div className="col-12"><Field label="Address" name="address" {...f} required /></div>
                  <div className="col-12"><Field label="Plan" name="plan" options={[["residential", "Residential"], ["commercial", "Commercial"], ["industrial", "Industrial"]]} {...f} /></div>
                </div>
                <button className="btn btn-solar w-100" type="submit" disabled={busy}>{busy ? "Creating..." : "Create account"}</button>
              </form>
              <p className="text-secondary small mt-3 mb-0">Already have an account? <Link to="/login">Login</Link></p>
            </div></div>
          </div>
        </div>
      </div>
    </section>
  );
}