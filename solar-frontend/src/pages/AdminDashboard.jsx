import { Link } from "react-router-dom";
import { AreaChart, BarChart, Sparkline } from "../components/Charts.jsx";
import { Empty, Status } from "../components/Ui.jsx";
import { fmt } from "../hooks.js";

export default function AdminDashboard({ d }) {
  const c = d.chart;
  return (
    <div className="row g-3">
      <div className="col-xl-8">
        <div className="card h-100"><div className="card-body">
          <h5 className="card-title">Billing Performance</h5>
          <div className="row g-3">
            <div className="col-md-7">
              <div className="row g-3">
                <div className="col-6 col-sm-4"><div className="stat-box"><small>Status</small><div className="stat-val">Active</div></div></div>
                <div className="col-6 col-sm-4"><div className="stat-box"><small>Total billed</small><div className="stat-val">{fmt(d.total_billed)}</div></div></div>
                <div className="col-12 col-sm-4"><div className="stat-box"><small>Collected</small><div className="stat-val good">{fmt(d.collected)}</div></div></div>
                <div className="col-6"><div className="stat-box"><small>Outstanding (KES)</small><div className="stat-val bad">{fmt(d.outstanding)}</div></div></div>
                <div className="col-6"><div className="stat-box"><small>Overdue bills</small><div className="stat-val warn">{d.overdue_count}</div></div></div>
                <div className="col-12"><div className="stat-box"><small>Units billed in {d.latest.label}</small><div className="stat-val lg">{fmt(d.latest.units)} kWh</div></div></div>
              </div>
            </div>
            <div className="col-md-5">
              <div className="photo-tile">
                <img src="/images/panel-photo.svg" alt="Solar panels" />
                <div className="photo-label"><small>Total number of customers</small><strong>{d.customer_count} Customers</strong></div>
              </div>
            </div>
          </div>
        </div></div>
      </div>

      <div className="col-xl-4">
        <div className="card h-100"><div className="card-body">
          <div className="d-flex justify-content-between align-items-start">
            <div>
              <h5 className="card-title mb-0">Units Billed <small className="text-secondary fw-normal">kWh</small></h5>
              <span className="updated">Updated just now</span>
            </div>
            <span className="pill">Monthly</span>
          </div>
          <div className="chart-box mt-3"><BarChart labels={c.labels} values={c.units} /></div>
          <small className="text-secondary d-block mt-2">Total units billed: {fmt(d.total_units)} kWh</small>
        </div></div>
      </div>

      <div className="col-md-5 col-xl-3">
        <div className="card h-100"><div className="card-body d-flex flex-column">
          <div className="d-flex justify-content-between">
            <div className="icon-tile"><i className="bi bi-pie-chart-fill" /></div>
            <div className="info-ring" title="Units billed this month"><i className="bi bi-info" /></div>
          </div>
          <div className="stat-val lg mt-3">{fmt(d.latest.units)} kWh</div>
          <div className="d-flex align-items-end gap-2 mt-auto">
            <div className="small">
              <div className="fw-semibold">Consumption</div>
              <div className="text-secondary">{d.latest.label}</div>
              <div className="fw-semibold">Collected {d.collection_rate}%</div>
            </div>
            <div className="chart-box sm flex-fill"><Sparkline labels={c.labels} values={c.units} /></div>
          </div>
        </div></div>
      </div>

      <div className="col-md-7 col-xl-9">
        <div className="card h-100"><div className="card-body">
          <div className="row g-3 align-items-center">
            <div className="col-lg-4">
              <small className="fw-semibold d-block">Total billed</small>
              <div className="fw-semibold">KES {fmt(d.total_billed)}</div>
              <img src="/images/panel-array.svg" alt="" width="110" className="mt-2" />
              <div className="stat-val lg mt-2">{d.period}</div>
            </div>
            <div className="col-lg-8">
              <div className="row g-3 mini-stat">
                <div className="col-6 col-md-3"><div className="num">{d.customer_count}</div><div className="lbl"><i className="bi bi-people-fill c-blue" />Customers</div></div>
                <div className="col-6 col-md-3"><div className="num">{Number(d.avg_tariff).toFixed(1)} <small>KES/kWh</small></div><div className="lbl"><i className="bi bi-tag-fill c-green" />Avg tariff</div></div>
                <div className="col-6 col-md-3"><div className="num">{d.bill_count} <small>bills</small></div><div className="lbl"><i className="bi bi-lightning-charge-fill c-accent" />Generated</div></div>
                <div className="col-6 col-md-3"><div className="num">{d.co2_tonnes} <small>t</small></div><div className="lbl"><i className="bi bi-cloud-check-fill c-blue" />CO&#8322; saved</div></div>
              </div>
              <hr className="divider my-3" />
              <div className="row g-3 metric">
                <div className="col-sm-6">
                  <small>Billed</small>
                  <div className="row">
                    <div className="col-6"><div className="big">KES {fmt(d.billed_today)}</div><small>Today <i className="bi bi-arrow-up-right up" /></small></div>
                    <div className="col-6"><div className="big">KES {fmt(d.billed_30)}</div><small>Last 30 days <i className="bi bi-arrow-up-right up" /></small></div>
                  </div>
                </div>
                <div className="col-sm-6">
                  <small>Collected via M-Pesa</small>
                  <div className="row">
                    <div className="col-6"><div className="big">KES {fmt(d.collected_today)}</div><small>Today <i className="bi bi-arrow-up-right up" /></small></div>
                    <div className="col-6"><div className="big">KES {fmt(d.collected_30)}</div><small>Last 30 days <i className="bi bi-arrow-up-right up" /></small></div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div></div>
      </div>

      {d.forecast.count > 0 && (
        <div className="col-12">
          <div className="card"><div className="card-body">
            <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
              <h5 className="card-title mb-0"><i className="bi bi-graph-up-arrow text-success" /> Forecast for {d.forecast.period}</h5>
              <Link className="btn btn-sm btn-outline-soft" to="/forecast">Full forecast</Link>
            </div>
            <div className="row g-3">
              <div className="col-6 col-md-3"><div className="stat-box"><small>Expected revenue (KES)</small><div className="stat-val good">{fmt(d.forecast.amount)}</div></div></div>
              <div className="col-6 col-md-3"><div className="stat-box"><small>Expected usage</small><div className="stat-val">{fmt(d.forecast.kwh)} kWh</div></div></div>
              <div className="col-6 col-md-3"><div className="stat-box"><small>Customers forecast</small><div className="stat-val">{d.forecast.count}</div></div></div>
              <div className="col-6 col-md-3"><div className="stat-box"><small>Largest expected bill</small><div className="stat-val">{d.forecast.top[0] ? fmt(d.forecast.top[0].amount) : "-"}</div></div></div>
            </div>
          </div></div>
        </div>
      )}

      <div className="col-xl-5">
        <div className="card h-100"><div className="card-body d-flex flex-column">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h5 className="card-title mb-0">Monthly Usage</h5>
            <span className="small text-warning"><i className="bi bi-lightning-charge-fill" /> {fmt(d.latest.units)}kWh</span>
          </div>
          <div className="row g-2">
            {d.month_tiles.length === 0 && <div className="col-12 text-secondary">No usage yet.</div>}
            {d.month_tiles.map((t) => (
              <div className="col-3" key={t.label}>
                <div className="month-tile">
                  <div className="m">{t.label}</div>
                  <i className={`bi ${t.icon}`} />
                  <div className="u">{fmt(t.units)} kWh</div>
                </div>
              </div>
            ))}
          </div>
          {d.peak && (
            <div className="maxbar d-flex justify-content-between mt-auto pt-4">
              <span>Maximal used</span><span>{d.peak.label} {fmt(d.peak.units)} kWh</span>
            </div>
          )}
        </div></div>
      </div>

      <div className="col-xl-7">
        <div className="card h-100"><div className="card-body">
          <div className="d-flex justify-content-between align-items-center mb-2">
            <h5 className="card-title mb-0">Performance</h5>
            <span className="pill">Monthly</span>
          </div>
          <div className="chart-box lg"><AreaChart labels={c.labels} a={c.billed} b={c.collected} nameA="Billed" nameB="Collected" /></div>
        </div></div>
      </div>

      <div className="col-xl-6">
        <div className="card h-100"><div className="card-body">
          <div className="d-flex justify-content-between align-items-center mb-2">
            <h5 className="card-title mb-0">Recent bills</h5>
            <Link className="btn btn-sm btn-solar" to="/readings/new">+ Record reading</Link>
          </div>
          <div className="table-responsive">
            <table className="table table-hover align-middle">
              <thead><tr><th>Customer</th><th>Period</th><th>Amount</th><th>Status</th></tr></thead>
              <tbody>
                {d.recent_bills.length === 0 && <Empty cols={4} text="No bills yet." />}
                {d.recent_bills.map((b) => (
                  <tr key={b.id}><td>{b.customer}</td><td>{b.period}</td><td>KES {fmt(b.amount)}</td><td><Status value={b.status} /></td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div></div>
      </div>

      <div className="col-xl-6">
        <div className="card h-100"><div className="card-body">
          <div className="d-flex justify-content-between align-items-center mb-2">
            <h5 className="card-title mb-0">Recent payments</h5>
            <Link className="btn btn-sm btn-outline-soft" to="/payments">View all</Link>
          </div>
          <div className="table-responsive">
            <table className="table table-hover align-middle">
              <thead><tr><th>Customer</th><th>Amount</th><th>Status</th></tr></thead>
              <tbody>
                {d.recent_payments.length === 0 && <Empty cols={3} text="No payments yet." />}
                {d.recent_payments.map((p) => (
                  <tr key={p.id}><td>{p.customer || "-"}</td><td>KES {fmt(p.amount)}</td><td><Status value={p.status} /></td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div></div>
      </div>
    </div>
  );
}