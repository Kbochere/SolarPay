import { api } from "../api.js";
import { fmtDate, useLoad } from "../hooks.js";
import { Empty, ErrorBox, Loading } from "../components/Ui.jsx";
import { BarChart } from "../components/Charts.jsx";

export default function Usage() {
  const { data, loading, error } = useLoad(() => api.readings(), []);
  if (loading) return <Loading />;
  if (error) return <ErrorBox text={error} />;
  const recent = [...data].reverse().slice(-12).filter((r) => !r.is_baseline);

  return (
    <div className="row g-3">
      <div className="col-12"><div className="card"><div className="card-body">
        <h5 className="card-title">My usage (kWh per reading)</h5>
        <div className="chart-box lg">
          <BarChart labels={recent.map((r) => fmtDate(r.reading_date))} values={recent.map((r) => r.units_used)} />
        </div>
      </div></div></div>
      <div className="col-12"><div className="card"><div className="card-body">
        <h5 className="card-title">Meter readings</h5>
        <div className="table-responsive">
          <table className="table table-hover align-middle">
            <thead><tr><th>Date</th><th>Previous</th><th>Current</th><th>Used (kWh)</th></tr></thead>
            <tbody>
              {data.length === 0 && <Empty cols={4} text="No readings yet." />}
              {data.map((r) => (
                <tr key={r.id}>
                  <td>{fmtDate(r.reading_date)}</td><td>{r.previous_reading}</td><td>{r.current_reading}</td>
                  <td>{r.is_baseline ? <span className="text-secondary">Starting reading</span> : r.units_used}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div></div></div>
    </div>
  );
}