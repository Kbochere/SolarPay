import { Link } from "react-router-dom";
import { AreaChart, BarChart, Sparkline } from "../components/Charts.jsx";
import { Empty, Status } from "../components/Ui.jsx";
import { fmt, fmtDate, fmtDateTime } from "../hooks.js";

export default function CustomerDashboard({ d }) {
  const c = d.chart;
  const cu = d.customer;
  return (
    <div className="row g-3">
      <div className="col-xl-8">
        <div className="card h-100"><div className="card-body">
          <h5 className="card-title">My Account</h5>
          <div className="row g-3">
            <div className="col-md-7">
              <div className="row g-3">
                <div className="col-6 col-sm-4"><div className="stat-box"><small>Status</small><div className={`stat-val ${d.status_class}`}>{d.status_label}</div></div></div>
                <div className="col-6 col-sm-4"><div className="stat-box"><small>Tariff (KES/kWh)</small><div className="stat-val">{fmt(cu.tariff_per_kwh)}</div></div></div>
                <div className="col-12 col-sm-4"><div className="stat-box"><small>Last bill (KES)</small><div className="stat-val">{d.latest_bill ? fmt(d.latest_bill.amount) : "-"}</div></div></div>
                <div className="col-6"><div className="stat-box"><small>Plan</small><div className="stat-val">{cu.plan_display}</div></div></div>
                <div className="col-6"><div className="stat-box"><small>Paid so far (KES)</small><div className="stat-val good">{fmt(d.paid_total)}</div></div></div>
                <div className="col-12">
                  <div className="stat-box d-flex justify-content-between align-items-center flex-wrap gap-2">
                    <div><small>Balance due</small><div className={`stat-val lg ${d.balance ? "bad" : "good"}`}>KES {fmt(d.balance)}</div></div>
                    {d.balance > 0 && <Link className="btn btn-solar" to="/pay"><i className="bi bi-phone" /> Pay with M-Pesa</Link>}
                  </div>
                </div>
              </div>
            </div>
            <div className="col-md-5">
              <div className="photo-tile">
                <img src="/images/panel-photo.svg" alt="Solar panels" />
                <div className="photo-label"><small>Meter number</small><strong>{cu.meter_number}</strong></div>
              </div>
            </div>
          </div>
        </div></div>
      </div>

      <div className="col-xl-4">
        <div className="card h-100"><div className="card-body">
          <div className="d-flex justify-content-between align-items-start">
            <div>
              <h5 className="card-title mb-0">My Usage <small className="text-secondary fw-normal">kWh</small></h5>
              <span className="updated">{d.latest_reading ? `Last reading ${fmtDate(d.latest_reading.reading_date)}` : "No readings yet"}</span>
            </div>
            <span className="pill">Monthly</span>
          </div>
          <div className="chart-box mt-3"><BarChart labels={c.labels} values={c.units} /></div>
          <small className="text-secondary d-block mt-2">Total units billed: {fmt(d.units_total)} kWh</small>
        </div></div>
      </div>

      <div className="col-md-5 col-xl-3">
        <div className="card h-100"><div className="card-body d-flex flex-column">
          <div className="d-flex justify-content-between">
            <div className="icon-tile"><i className="bi bi-lightning-charge-fill" /></div>
            <div className="info-ring" title="Units used at the last meter reading"><i className="bi bi-info" /></div>
          </div>
          <div className="stat-val lg mt-3">{fmt(d.latest.units)} kWh</div>
          <div className="d-flex align-items-end gap-2 mt-auto">
            <div className="small">
              <div className="fw-semibold">Consumption</div>
              <div className="text-secondary">{d.latest.label}</div>
              <div className="fw-semibold">Paid {d.pay_rate}%</div>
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
              <div className="fw-semibold">KES {fmt(d.billed_total)}</div>
              <img src="/images/panel-array.svg" alt="" width="110" className="mt-2" />
              <div className="stat-val lg mt-2">{d.period}</div>
            </div>
            <div className="col-lg-8">
              <div className="row g-3 mini-stat">
                <div className="col-6 col-md-3"><div className="num">{d.bill_count}</div><div className="lbl"><i className="bi bi-receipt c-blue" />Bills</div></div>
                <div className="col-6 col-md-3"><div className="num">{d.unpaid_count}</div><div className="lbl"><i className="bi bi-hourglass-split c-accent" />Unpaid</div></div>
                <div className="col-6 col-md-3"><div className="num">{fmt(d.units_total)} <small>kWh</small></div><div className="lbl"><i className="bi bi-lightning-charge-fill c-green" />Total used</div></div>
                <div className="col-6 col-md-3"><div className="num">{d.co2_tonnes} <small>t</small></div><div className="lbl"><i className="bi bi-cloud-check-fill c-blue" />CO&#8322; saved</div></div>
              </div>
              <hr className="divider my-3" />
              <div className="row g-3 metric">
                <div className="col-sm-6">
                  <small>Next bill due</small>
                  <div className="big">{d.latest_bill ? fmtDate(d.latest_bill.due_date) : "-"}</div>
                  <small>{d.latest_bill ? `${d.latest_bill.period} · KES ${fmt(d.latest_bill.amount)}` : ""}</small>
                </div>
                <div className="col-sm-6">
                  <small>Meter &amp; address</small>
                  <div className="big">{cu.meter_number}</div>
                  <small>{cu.address}</small>
                </div>
              </div>
            </div>
          </div>
        </div></div>
      </div>

      <div className="col-12">
        <div className="card"><div className="card-body">
          {d.forecast ? (
            <>
              <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
                <h5 className="card-title mb-0"><i className="bi bi-graph-up-arrow text-success" /> Predicted bill for {d.forecast.period}</h5>
                <span className="pill">{d.forecast.model}</span>
              </div>
              <div className="row g-3">
                <div className="col-6 col-md-3"><div className="stat-box"><small>Expected usage</small><div className="stat-val">{fmt(d.forecast.kwh)} kWh</div></div></div>
                <div className="col-6 col-md-3"><div className="stat-box"><small>Expected bill (KES)</small><div className="stat-val good">{fmt(d.forecast.amount)}</div></div></div>
                <div className="col-6 col-md-3"><div className="stat-box"><small>Likely range</small><div className="stat-val">{d.forecast.lower_amount != null ? `${fmt(d.forecast.lower_amount)}-${fmt(d.forecast.upper_amount)}` : "-"}</div></div></div>
                <div className="col-6 col-md-3"><div className="stat-box"><small>Confidence</small><div className={`stat-val ${d.forecast.confidence === "good" ? "good" : d.forecast.confidence === "fair" ? "warn" : "bad"}`}>{d.forecast.confidence[0].toUpperCase() + d.forecast.confidence.slice(1)}</div></div></div>
              </div>
              <small className="text-secondary d-block mt-3">
                Estimate from {d.forecast.points} month(s) of your readings. The range is where your bill is likely to fall about 8 times out of 10. Your real bill uses your actual meter reading.
              </small>
            </>
          ) : (
            <span className="text-secondary">A forecast appears after your second meter reading.</span>
          )}
        </div></div>
      </div>

      <div className="col-xl-5">
        <div className="card h-100"><div className="card-body d-flex flex-column">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h5 className="card-title mb-0">Monthly Usage</h5>
            <span className="small text-warning"><i className="bi bi-lightning-charge-fill" /> {fmt(d.latest.units)}kWh</span>
          </div>
          <div className="row g-2">
            {d.month_tiles.length === 0 && <div className="col-12 text-secondary">No readings yet.</div>}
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
            <span className="pill">Billed vs paid</span>
          </div>
          <div className="chart-box lg"><AreaChart labels={c.bill_labels} a={c.billed} b={c.paid} nameA="Billed" nameB="Paid" /></div>
        </div></div>
      </div>

      <div className="col-xl-6">
        <div className="card h-100"><div className="card-body">
          <div className="d-flex justify-content-between align-items-center mb-2">
            <h5 className="card-title mb-0">My bills</h5>
            <Link className="btn btn-sm btn-outline-soft" to="/my-bills">View all</Link>
          </div>
          <div className="table-responsive">
            <table className="table table-hover align-middle">
              <thead><tr><th>Period</th><th>kWh</th><th>Amount</th><th>Status</th></tr></thead>
              <tbody>
                {d.bills.length === 0 && <Empty cols={4} text="No bills yet." />}
                {d.bills.map((b) => (
                  <tr key={b.id}><td>{b.period}</td><td>{fmt(b.units_kwh)}</td><td>KES {fmt(b.amount)}</td><td><Status value={b.status} /></td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div></div>
      </div>

      <div className="col-xl-6">
        <div className="card h-100"><div className="card-body">
          <h5 className="card-title">My recent payments</h5>
          <div className="table-responsive">
            <table className="table table-hover align-middle">
              <thead><tr><th>Date</th><th>Amount</th><th>Phone</th><th>Status</th></tr></thead>
              <tbody>
                {d.payments.length === 0 && <Empty cols={4} text="No payments yet." />}
                {d.payments.map((p) => (
                  <tr key={p.id}><td>{fmtDateTime(p.created_at)}</td><td>KES {fmt(p.amount)}</td><td>{p.phone_number}</td><td><Status value={p.status} /></td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div></div>
      </div>
    </div>
  );
}