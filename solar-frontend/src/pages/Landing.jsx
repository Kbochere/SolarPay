import { Link, Navigate } from "react-router-dom";
import { useAuth } from "../auth.jsx";
import ContactForm from "../components/ContactForm.jsx";

export default function Landing() {
  const { user } = useAuth();
  if (user) return <Navigate to="/dashboard" replace />;
  return (
    <>
    <section className="hero-photo">
      <div
        className="hero-bg"
        style={{ backgroundImage: "url('/images/solar-bg.jpg'), url('/images/panel-photo.svg')" }}
      />
      <div className="container py-5">
        <div className="row">
          <div className="col-lg-7">
            <div className="d-flex align-items-center gap-2 mb-4 brand-line">
              <img src="/images/logo.svg" alt="" width="40" height="40" className="rounded-3" />
              <span className="fw-bold fs-5">SolarPay</span>
            </div>
            <h1>Power your home. <span>Pay with ease.</span></h1>
            <p className="lead mt-3">
              Track how much solar energy you use, see your monthly bill, and pay straight from your phone with M-Pesa.
            </p>
            <div className="d-flex gap-2 mt-4 flex-wrap">
              <Link className="btn btn-solar btn-lg px-4" to="/login"><i className="bi bi-box-arrow-in-right" /> Sign in</Link>
              <Link className="btn btn-outline-soft btn-lg px-4" to="/register"><i className="bi bi-person-plus" /> Get started</Link>
              <a className="btn btn-link text-light text-decoration-none" href="#contact"><i className="bi bi-chat-dots" /> Contact us</a>
            </div>
            <div className="row g-3 mt-4">
              <div className="col-sm-4"><div className="stat-box"><i className="bi bi-lightning-charge-fill text-warning" /><div className="small mt-1">Live usage</div></div></div>
              <div className="col-sm-4"><div className="stat-box"><i className="bi bi-receipt text-info" /><div className="small mt-1">Clear bills</div></div></div>
              <div className="col-sm-4"><div className="stat-box"><i className="bi bi-phone-fill text-success" /><div className="small mt-1">Pay in seconds</div></div></div>
            </div>
          </div>
        </div>
      </div>
    </section>
    <ContactForm />
    </>
  );
}