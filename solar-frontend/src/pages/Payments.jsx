import { useSearchParams } from "react-router-dom";
import { api } from "../api.js";
import { fmt, fmtDateTime, useLoad } from "../hooks.js";
import { Empty, ErrorBox, Loading, Status } from "../components/Ui.jsx";

const FILTERS = [["", "All"], ["success", "Successful"], ["pending", "Pending"], ["failed", "Failed"]];

export default function Payments() {
  const [params, setParams] = useSearchParams();
  const status = params.get("status") || "";
  const { data, loading, error } = useLoad(() => api.payments(status), [status]);

  return (
    <div className="card"><div className="card-body">
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
        <h5 className="card-title mb-0">M-Pesa payments</h5>
        {data && <span className="text-secondary">Collected: <strong className="text-success">KES {fmt(data.total)}</strong></span>}
      </div>
      <div className="btn-group mb-3" role="group">
        {FILTERS.map(([v, t]) => (
          <button key={v} type="button" className={`btn btn-sm btn-outline-soft ${status === v ? "active" : ""}`}
            onClick={() => setParams(v ? { status: v } : {})}>{t}</button>
        ))}
      </div>
      <ErrorBox text={error} />
      {loading ? <Loading /> : (
        <div className="table-responsive">
          <table className="table table-hover align-middle">
            <thead><tr><th>Date</th><th>Customer</th><th>Bill</th><th>Phone</th><th>Amount</th><th>Transaction</th><th>Status</th></tr></thead>
            <tbody>
              {data.results.length === 0 && <Empty cols={7} text="No payments." />}
              {data.results.map((p) => (
                <tr key={p.id}>
                  <td>{fmtDateTime(p.created_at)}</td><td>{p.customer || "-"}</td><td>{p.bill || "-"}</td>
                  <td>{p.phone_number}</td><td>KES {fmt(p.amount)}</td>
                  <td className="small text-secondary">{p.transaction_id || "-"}</td>
                  <td><Status value={p.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div></div>
  );
}