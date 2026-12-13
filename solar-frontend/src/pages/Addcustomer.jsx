import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, errorText } from "../api.js";
import { useFlash } from "../flash.jsx";
import { BackLink, Field } from "../components/Ui.jsx";

const EMPTY = {
  username: "", password: "", first_name: "", last_name: "", email: "",
  phone_number: "", address: "", meter_number: "", plan: "residential", tariff_per_kwh: "25.00",
};

export default function AddCustomer() {
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const flash = useFlash();
  const navigate = useNavigate();
  const f = { form, setForm, errors };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    try {
      const c = await api.addCustomer(form);
      flash("success", `Customer account created for ${c.name}.`);
      navigate("/customers");
    } catch (err) {
      setErrors(err.data?.errors || {});
      flash("danger", errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="row justify-content-center"><div className="col-lg-8 col-xl-7">
      <div className="card"><div className="card-body p-4">
        <h5 className="card-title">Add customer</h5>
        <form onSubmit={submit}>
          <div className="row">
            <div className="col-md-6"><Field label="Username" name="username" {...f} required /></div>
            <div className="col-md-6"><Field label="Password" name="password" type="password" help="At least 6 characters" {...f} required /></div>
            <div className="col-md-6"><Field label="First name" name="first_name" {...f} required /></div>
            <div className="col-md-6"><Field label="Last name" name="last_name" {...f} /></div>
            <div className="col-md-6"><Field label="Email" name="email" type="email" {...f} /></div>
            <div className="col-md-6"><Field label="Phone number" name="phone_number" placeholder="07XXXXXXXX" {...f} required /></div>
            <div className="col-12"><Field label="Address" name="address" {...f} required /></div>
            <div className="col-md-4"><Field label="Meter number" name="meter_number" {...f} required /></div>
            <div className="col-md-4"><Field label="Plan" name="plan" options={[["residential", "Residential"], ["commercial", "Commercial"], ["industrial", "Industrial"]]} {...f} /></div>
            <div className="col-md-4"><Field label="Tariff (KES per kWh)" name="tariff_per_kwh" type="number" step="0.01" min="0" {...f} required /></div>
          </div>
          <button className="btn btn-solar" type="submit" disabled={busy}>{busy ? "Saving..." : "Create customer"}</button>{" "}
          <BackLink to="/customers">Cancel</BackLink>
        </form>
      </div></div>
    </div></div>
  );
}