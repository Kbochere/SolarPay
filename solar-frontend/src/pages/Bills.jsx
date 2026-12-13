import { Link, useSearchParams } from "react-router-dom";
import { api } from "../api.js";
import { fmt, fmtDate, useLoad } from "../hooks.js";
import { Empty, ErrorBox, Loading, Status } from "../components/Ui.jsx";
import { useAuth } from "../auth.jsx";

const FILTERS = [["", "All"], ["unpaid", "Unpaid"], ["overdue", "Overdue"], ["paid", "Paid"]];

/** Used by the admin (all bills) and the customer (My bills). */
export default function Bills() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const status = params.get("status") || "";
  const { data, loading, error } = useLoad(() => api.bills(status), [status]);
  const admin = user.is_staff;

  return (
    <div className="card"><div className="card-body">
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
        <h5 className="card-title mb-0">{admin ? "All bills" : "My bills"}</h5>
        {admin
          ? <Link className="btn btn-solar btn-sm" to="/readings/new"><i className="bi bi-plus-lg" /> Record reading</Link>
          : <Link className="btn btn-solar btn-sm" to="/pay"><i className="bi bi-phone" /> Pay with M-Pesa</Link>}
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
            <thead>
              <tr>{admin && <th>Customer</th>}{admin && <th>Meter</th>}<th>Period</th><th>kWh</th><th>Rate</th><th>Amount</th><th>Due</th><th>Status</th>{!admin && <th />}</tr>
            </thead>
            <tbody>
              {data.length === 0 && <Empty cols={9} text="No bills." />}
              {data.map((b) => (
                <tr key={b.id}>
                  {admin && <td>{b.customer}</td>}{admin && <td>{b.meter_number}</td>}
                  <td>{b.period}</td><td>{b.units_kwh}</td><td>{b.rate}</td>
                  <td>KES {fmt(b.amount)}</td><td>{fmtDate(b.due_date)}</td>
                  <td><Status value={b.status} /></td>
                  {!admin && <td>{b.status !== "paid" && <Link className="btn btn-sm btn-solar" to={`/pay?bill=${b.id}`}>Pay</Link>}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div></div>
  );
}