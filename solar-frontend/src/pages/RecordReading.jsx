import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, errorText } from "../api.js";
import { useFlash } from "../flash.jsx";
import { useLoad } from "../hooks.js";
import { BackLink, Field, Loading } from "../components/Ui.jsx";

export default function RecordReading() {
  const today = new Date().toISOString().slice(0, 10);
  const { data: customers, loading } = useLoad(() => api.customers(), []);
  const [form, setForm] = useState({ customer: "", reading_date: today, current_reading: "", create_bill: true });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const flash = useFlash();
  const navigate = useNavigate();

  if (loading) return <Loading />;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    try {
      const res = await api.addReading({ ...form, customer: form.customer || customers[0]?.id });
      flash("success", res.detail);
      navigate("/bills");
    } catch (err) {
      const e2 = err.data?.errors || {};
      setErrors(e2);
      flash("danger", e2.__all__?.[0] || errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const f = { form, setForm, errors };
  return (
    <div className="row justify-content-center"><div className="col-lg-7 col-xl-5">
      <div className="card"><div className="card-body p-4">
        <h5 className="card-title">Record meter reading</h5>
        <p className="text-secondary small">
          A customer's first reading is only the starting point. Bills begin from the next reading.
        </p>
        <form onSubmit={submit}>
          <Field label="Customer" name="customer"
            options={customers.map((c) => [c.id, `${c.name} (${c.meter_number})`])} {...f} />
          <Field label="Reading date" name="reading_date" type="date" {...f} required />
          <Field label="Current meter reading (kWh)" name="current_reading" type="number" step="0.01" min="0" {...f} required />
          <div className="form-check mb-3">
            <input className="form-check-input" type="checkbox" id="create_bill" checked={form.create_bill}
              onChange={(e) => setForm({ ...form, create_bill: e.target.checked })} />
            <label className="form-check-label" htmlFor="create_bill">Generate the bill from this reading (due in 14 days)</label>
          </div>
          <button className="btn btn-solar" type="submit" disabled={busy || customers.length === 0}>{busy ? "Saving..." : "Save reading"}</button>{" "}
          <BackLink to="/dashboard">Cancel</BackLink>
        </form>
      </div></div>
    </div></div>
  );
}