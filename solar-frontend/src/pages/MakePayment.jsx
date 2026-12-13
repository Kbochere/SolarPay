import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { api, errorText } from "../api.js";
import { useAuth } from "../auth.jsx";
import { useFlash } from "../flash.jsx";
import { fmt, useLoad } from "../hooks.js";
import { BackLink, Loading } from "../components/Ui.jsx";

export default function MakePayment() {
  const { user } = useAuth();
  const [params] = useSearchParams();
  const { data: bills, loading } = useLoad(() => api.openBills(), []);
  const [bill, setBill] = useState(params.get("bill") || "");
  const [phone, setPhone] = useState(user.customer?.phone_number || "");
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const flash = useFlash();
  const navigate = useNavigate();

  // choose the first bill and fill in its amount
  useEffect(() => {
    if (!bills || bills.length === 0) return;
    const chosen = bills.find((b) => String(b.id) === String(bill)) || bills[0];
    if (String(chosen.id) !== String(bill)) setBill(String(chosen.id));
    setAmount(String(Math.round(chosen.amount)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bills, bill]);

  if (loading) return <Loading />;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await api.pay({ bill, phone_number: phone, amount });
      flash("success", res.detail);
      navigate("/dashboard");
    } catch (err) {
      flash("danger", errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="row justify-content-center"><div className="col-lg-7 col-xl-5">
      <div className="card"><div className="card-body p-4">
        <h5 className="card-title"><i className="bi bi-phone-fill text-success" /> Pay a bill with M-Pesa</h5>
        {bills.length === 0 ? (
          <p className="text-secondary mb-0">You have no unpaid bills.</p>
        ) : (
          <form onSubmit={submit}>
            <div className="mb-3">
              <label className="form-label" htmlFor="bill">Bill</label>
              <select className="form-select" id="bill" value={bill} onChange={(e) => setBill(e.target.value)} required>
                {bills.map((b) => (
                  <option key={b.id} value={b.id}>
                    {user.is_staff ? `${b.customer} - ` : ""}{b.period} - KES {fmt(b.amount)}
                  </option>
                ))}
              </select>
            </div>
            <div className="mb-3">
              <label className="form-label" htmlFor="phone">M-Pesa phone number</label>
              <input className="form-control" type="tel" id="phone" placeholder="07XXXXXXXX" value={phone} onChange={(e) => setPhone(e.target.value)} required />
            </div>
            <div className="mb-3">
              <label className="form-label" htmlFor="amount">Amount (KES)</label>
              <input className="form-control" type="number" id="amount" min="1" step="1" value={amount} onChange={(e) => setAmount(e.target.value)} required />
            </div>
            <button className="btn btn-solar" type="submit" disabled={busy}>{busy ? "Sending..." : "Send payment prompt"}</button>{" "}
            <BackLink to="/dashboard">Cancel</BackLink>
          </form>
        )}
      </div></div>
    </div></div>
  );
}