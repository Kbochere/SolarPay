import { useAuth } from "../auth.jsx";

export default function Profile() {
  const { user } = useAuth();
  const c = user.customer;
  const row = (label, value) => (
    <>
      <dt className="col-sm-4 text-secondary fw-normal">{label}</dt>
      <dd className="col-sm-8">{value}</dd>
    </>
  );
  return (
    <div className="row justify-content-center"><div className="col-lg-7 col-xl-6">
      <div className="card"><div className="card-body p-4">
        <div className="d-flex align-items-center gap-3 mb-4">
          <div className="avatar fs-4" style={{ width: 56, height: 56 }}>{user.username.slice(0, 1).toUpperCase()}</div>
          <div>
            <h5 className="mb-0">{user.name}</h5>
            <span className="text-secondary">{user.is_staff ? "Administrator" : "Customer"}</span>
          </div>
        </div>
        <dl className="row mb-0">
          {row("Username", user.username)}
          {c && row("Email", c.email || "Not set")}
          {c && row("Phone", c.phone_number)}
          {c && row("Address", c.address)}
          {c && row("Meter number", c.meter_number)}
          {c && row("Plan", c.plan_display)}
          {c && row("Tariff", `KES ${c.tariff_per_kwh} per kWh`)}
        </dl>
      </div></div>
    </div></div>
  );
}