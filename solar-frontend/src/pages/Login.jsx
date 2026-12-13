import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../auth.jsx";
import { errorText } from "../api.js";

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/dashboard" replace />;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await login(username, password);
      navigate("/dashboard");
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="hero">
      <div className="container py-5">
        <div className="row justify-content-center">
          <div className="col-sm-10 col-md-7 col-lg-5 col-xl-4">
            <div className="card">
              <div className="card-body p-4">
                <div className="d-flex align-items-center gap-2 mb-4">
                  <img src="/images/logo.svg" alt="" width="38" height="38" className="rounded-3" />
                  <span className="fw-bold fs-5">SolarPay</span>
                </div>
                <h5 className="card-title">Login to your account</h5>
                {error && <div className="alert alert-danger" role="alert">{error}</div>}
                <form onSubmit={submit}>
                  <div className="mb-3">
                    <label className="form-label" htmlFor="username">Username</label>
                    <input className="form-control" id="username" value={username} onChange={(e) => setUsername(e.target.value)} required autoFocus />
                  </div>
                  <div className="mb-3">
                    <label className="form-label" htmlFor="password">Password</label>
                    <input className="form-control" type="password" id="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
                  </div>
                  <button className="btn btn-solar w-100" type="submit" disabled={busy}>{busy ? "Signing in..." : "Login"}</button>
                </form>
                <p className="text-secondary small mt-3 mb-0">New here? <Link to="/register">Create an account</Link></p>
                <Link className="btn btn-outline-soft w-100 mt-3" to="/">Back to home</Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}