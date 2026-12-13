import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../api.js";
import { fmt, useLoad } from "../hooks.js";
import { Empty, ErrorBox, Loading } from "../components/Ui.jsx";

export default function Customers() {
  const [params, setParams] = useSearchParams();
  const q = params.get("q") || "";
  const [text, setText] = useState(q);
  const { data, loading, error } = useLoad(() => api.customers(q), [q]);

  return (
    <div className="card"><div className="card-body">
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
        <h5 className="card-title mb-0">Customers</h5>
        <Link className="btn btn-solar btn-sm" to="/customers/add"><i className="bi bi-plus-lg" /> Add customer</Link>
      </div>
      <form className="d-flex gap-2 mb-3" onSubmit={(e) => { e.preventDefault(); setParams(text ? { q: text } : {}); }}>
        <input className="form-control" placeholder="Search name, meter or phone" value={text} onChange={(e) => setText(e.target.value)} />
        <button className="btn btn-outline-soft" type="submit">Search</button>
      </form>
      <ErrorBox text={error} />
      {loading ? <Loading /> : (
        <div className="table-responsive">
          <table className="table table-hover align-middle">
            <thead><tr><th>Name</th><th>Meter</th><th>Phone</th><th>Plan</th><th>Tariff</th><th>Balance</th></tr></thead>
            <tbody>
              {data.length === 0 && <Empty cols={6} text="No customers found." />}
              {data.map((c) => (
                <tr key={c.id}>
                  <td>{c.name}<div className="small text-secondary">{c.username}</div></td>
                  <td>{c.meter_number}</td><td>{c.phone_number}</td><td>{c.plan_display}</td>
                  <td>KES {c.tariff_per_kwh}</td><td>KES {fmt(c.balance)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div></div>
  );
}