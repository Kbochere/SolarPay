import { api } from "../api.js";
import { fmt, useLoad } from "../hooks.js";
import { Empty, ErrorBox, Loading } from "../components/Ui.jsx";

export default function Forecast() {
  const { data, loading, error } = useLoad(() => api.forecast(), []);
  if (loading) return <Loading />;
  if (error) return <ErrorBox text={error} />;

  return (
    <div className="row g-3">
      <div className="col-12"><div className="card"><div className="card-body">
        <h5 className="card-title"><i className="bi bi-graph-up-arrow text-success" /> Expected billing for {data.period || "next month"}</h5>
        <div className="row g-3">
          <div className="col-6 col-md-4"><div className="stat-box"><small>Expected revenue (KES)</small><div className="stat-val good">{fmt(data.total_amount)}</div></div></div>
          <div className="col-6 col-md-4"><div className="stat-box"><small>Expected usage</small><div className="stat-val">{fmt(data.total_kwh)} kWh</div></div></div>
          <div className="col-12 col-md-4"><div className="stat-box"><small>Customers with a forecast</small><div className="stat-val">{data.results.length}</div></div></div>
        </div>
        <small className="text-secondary d-block mt-3">
          Each customer's usage is predicted from their own monthly readings. Several simple models are tested on that customer's past months and the best one is used.
        </small>
      </div></div></div>

      <div className="col-12"><div className="card"><div className="card-body">
        <h5 className="card-title">By customer</h5>
        <div className="table-responsive">
          <table className="table table-hover align-middle">
            <thead><tr><th>Customer</th><th>Meter</th><th>Expected kWh</th><th>Range (kWh)</th><th>Expected bill</th><th>Model</th><th>Months</th><th>Typical error</th><th>Confidence</th></tr></thead>
            <tbody>
              {data.results.length === 0 && <Empty cols={9} text="No forecasts yet. Record at least two meter readings for a customer." />}
              {data.results.map((f) => (
                <tr key={f.meter_number}>
                  <td>{f.customer}</td><td>{f.meter_number}</td><td>{f.kwh}</td>
                  <td>{f.lower != null ? `${f.lower} - ${f.upper}` : "-"}</td>
                  <td>KES {fmt(f.amount)}</td><td className="small">{f.model}</td><td>{f.points}</td>
                  <td>{f.mae != null ? `±${f.mae} kWh` : "-"}</td>
                  <td><span className={`badge rounded-pill status status-${f.confidence === "good" ? "paid" : f.confidence === "fair" ? "unpaid" : "overdue"}`}>{f.confidence[0].toUpperCase() + f.confidence.slice(1)}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div></div></div>
    </div>
  );
}