import { api } from "../api.js";
import { fmt, useLoad } from "../hooks.js";
import { Empty, ErrorBox, Loading } from "../components/Ui.jsx";

export default function Reports() {
  const { data, loading, error } = useLoad(() => api.reports(), []);
  if (loading) return <Loading />;
  if (error) return <ErrorBox text={error} />;

  const download = async () => {
    const blob = await api.exportCsv();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "solarpay_bills.csv"; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="row g-3">
      <div className="col-12"><div className="card"><div className="card-body">
        <div className="d-flex justify-content-between align-items-center mb-2">
          <h5 className="card-title mb-0">Monthly summary</h5>
          <button className="btn btn-solar btn-sm" onClick={download}><i className="bi bi-download" /> Download CSV</button>
        </div>
        <div className="table-responsive">
          <table className="table table-hover align-middle">
            <thead><tr><th>Period</th><th>Bills</th><th>Units (kWh)</th><th>Billed</th><th>Collected</th><th>Outstanding</th></tr></thead>
            <tbody>
              {data.monthly.length === 0 && <Empty cols={6} text="No bills yet." />}
              {data.monthly.map((m) => (
                <tr key={m.period}>
                  <td>{m.period}</td><td>{m.bills}</td><td>{fmt(m.units)}</td>
                  <td>KES {fmt(m.billed)}</td><td className="text-success">KES {fmt(m.collected)}</td>
                  <td className="text-danger">KES {fmt(m.outstanding)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div></div></div>

      <div className="col-xl-6"><div className="card h-100"><div className="card-body">
        <h5 className="card-title">Customers who owe</h5>
        <table className="table table-hover align-middle">
          <thead><tr><th>Customer</th><th>Meter</th><th>Owed</th></tr></thead>
          <tbody>
            {data.debtors.length === 0 && <Empty cols={3} text="Nobody owes anything." />}
            {data.debtors.map((c) => (
              <tr key={c.meter_number}><td>{c.name}</td><td>{c.meter_number}</td><td className="text-danger">KES {fmt(c.owed)}</td></tr>
            ))}
          </tbody>
        </table>
      </div></div></div>

      <div className="col-xl-6"><div className="card h-100"><div className="card-body">
        <h5 className="card-title">Top consumers</h5>
        <table className="table table-hover align-middle">
          <thead><tr><th>Customer</th><th>Meter</th><th>Units (kWh)</th></tr></thead>
          <tbody>
            {data.top_users.length === 0 && <Empty cols={3} text="No usage yet." />}
            {data.top_users.map((c) => (
              <tr key={c.meter_number}><td>{c.name}</td><td>{c.meter_number}</td><td>{fmt(c.units)}</td></tr>
            ))}
          </tbody>
        </table>
      </div></div></div>
    </div>
  );
}