import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Offcanvas } from "bootstrap";
import { useAuth } from "../auth.jsx";
import { api } from "../api.js";
import { FlashList } from "../flash.jsx";

/** A collapsible menu group (state is handled in React, styled by Bootstrap). */
function Group({ icon, title, open, children, onToggle }) {
  return (
    <li>
      <a
        className={`nav-link ${open ? "active" : ""}`}
        role="button"
        href="#!"
        aria-expanded={open}
        onClick={(e) => { e.preventDefault(); onToggle(); }}
      >
        <i className={`bi ${icon}`} /> {title} <i className="bi bi-chevron-down chev" />
      </a>
      <div className={`collapse ${open ? "show" : ""}`}>
        <ul className="nav flex-column sub-nav">{children}</ul>
      </div>
    </li>
  );
}

export default function Layout({ heading }) {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const status = params.get("status") || "";
  const [forced, setForced] = useState({});
  const [menu, setMenu] = useState(false);
  const [q, setQ] = useState("");

  // close the phone menu after moving to another page
  useEffect(() => {
    const el = document.getElementById("sidebar");
    const inst = el && Offcanvas.getInstance(el);
    if (inst) inst.hide();
    setMenu(false);
  }, [pathname, status]);

  const groups = {
    dash: ["/dashboard", "/reports", "/forecast"].includes(pathname),
    cust: ["/customers", "/customers/add"].includes(pathname),
    bills: pathname === "/bills",
    pay: pathname === "/payments",
  };
  const open = (k) => (forced[k] !== undefined ? forced[k] : groups[k]);
  const toggle = (k) => setForced({ ...forced, [k]: !open(k) });
  const sub = (to, label, active) => (
    <li><Link className={`nav-link ${active ? "active" : ""}`} to={to}>{label}</Link></li>
  );
  const item = (to, icon, label) => (
    <li>
      <NavLink className="nav-link" to={to} end>
        <i className={`bi ${icon}`} /> {label}
      </NavLink>
    </li>
  );

  const downloadCsv = async (e) => {
    e.preventDefault();
    const blob = await api.exportCsv();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "solarpay_bills.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const doLogout = async (e) => {
    e.preventDefault();
    await logout();
    navigate("/");
  };

  const fullscreen = () =>
    document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();

  return (
    <div className="app">
      <aside className="sidebar offcanvas-lg offcanvas-start" tabIndex="-1" id="sidebar" aria-label="Main menu">
        <div className="offcanvas-header d-lg-none justify-content-end pb-0">
          <button type="button" className="btn-close" data-bs-dismiss="offcanvas" data-bs-target="#sidebar" aria-label="Close" />
        </div>
        <div className="sidebar-inner">
          <Link className="brand" to="/dashboard">
            <img src="/images/logo.svg" alt="" width="34" height="34" /> SolarPay
          </Link>

          <ul className="nav flex-column side-nav">
            {user.is_staff ? (
              <>
                <Group icon="bi-speedometer2" title="Dashboard" open={open("dash")} onToggle={() => toggle("dash")}>
                  {sub("/dashboard", "Overview", pathname === "/dashboard")}
                  {sub("/reports", "Reports", pathname === "/reports")}
                  {sub("/forecast", "Forecast", pathname === "/forecast")}
                  <li><a className="nav-link" href="#!" onClick={downloadCsv}>Download CSV</a></li>
                </Group>

                <li className="side-label">Billing</li>
                <Group icon="bi-people" title="Customers" open={open("cust")} onToggle={() => toggle("cust")}>
                  {sub("/customers", "All customers", pathname === "/customers")}
                  {sub("/customers/add", "Add customer", pathname === "/customers/add")}
                </Group>
                {item("/readings/new", "bi-speedometer", "Record reading")}
                <Group icon="bi-receipt" title="Bills" open={open("bills")} onToggle={() => toggle("bills")}>
                  {sub("/bills", "All bills", pathname === "/bills" && !status)}
                  {sub("/bills?status=unpaid", "Unpaid", pathname === "/bills" && status === "unpaid")}
                  {sub("/bills?status=overdue", "Overdue", pathname === "/bills" && status === "overdue")}
                  {sub("/bills?status=paid", "Paid", pathname === "/bills" && status === "paid")}
                </Group>
                <Group icon="bi-phone" title="Payments" open={open("pay")} onToggle={() => toggle("pay")}>
                  {sub("/payments", "All payments", pathname === "/payments" && !status)}
                  {sub("/payments?status=success", "Successful", pathname === "/payments" && status === "success")}
                  {sub("/payments?status=pending", "Pending", pathname === "/payments" && status === "pending")}
                  {sub("/payments?status=failed", "Failed", pathname === "/payments" && status === "failed")}
                </Group>
                {item("/enquiries", "bi-chat-dots", "Messages")}

                <li className="side-label">System</li>
                <li><a className="nav-link" href="/admin/" target="_blank" rel="noreferrer"><i className="bi bi-gear" /> Admin panel</a></li>
              </>
            ) : (
              <>
                {item("/dashboard", "bi-speedometer2", "Dashboard")}
                <li className="side-label">My account</li>
                {item("/usage", "bi-lightning-charge", "My usage")}
                {item("/my-bills", "bi-receipt", "My bills")}
                {item("/pay", "bi-phone", "Pay with M-Pesa")}
              </>
            )}

            <li className="side-label">Account</li>
            {item("/profile", "bi-person", "Profile")}
            <li><a className="nav-link" href="#!" onClick={doLogout}><i className="bi bi-box-arrow-right" /> Logout</a></li>
          </ul>

          <div className="promo mt-4">
            <img src="/images/promo-panel.svg" alt="" />
            <span>SolarPay</span>
          </div>
        </div>
      </aside>

      <div className="app-main">
        <header className="topbar">
          <button className="icon-btn d-lg-none" type="button" data-bs-toggle="offcanvas" data-bs-target="#sidebar" aria-controls="sidebar" aria-label="Open menu">
            <i className="bi bi-list" />
          </button>

          {user.is_staff && (
            <form
              className="search"
              role="search"
              onSubmit={(e) => { e.preventDefault(); navigate(`/customers?q=${encodeURIComponent(q)}`); }}
            >
              <input className="form-control" type="search" placeholder="Search customers" aria-label="Search customers" value={q} onChange={(e) => setQ(e.target.value)} />
              <button type="submit" aria-label="Search"><i className="bi bi-search" /></button>
            </form>
          )}

          <div className="ms-auto d-flex align-items-center gap-1">
            <span className="d-none d-md-inline text-secondary me-2">{heading || (user.is_staff ? "Administrator" : user.name)}</span>
            <button className="icon-btn d-none d-sm-inline" type="button" onClick={fullscreen} aria-label="Fullscreen"><i className="bi bi-fullscreen" /></button>
            <div className="dropdown">
              <button className="avatar" type="button" data-bs-toggle="dropdown" aria-expanded="false" aria-label="Account menu">
                {user.username.slice(0, 1).toUpperCase()}
              </button>
              <ul className="dropdown-menu dropdown-menu-end">
                <li>
                  <span className="dropdown-item-text">
                    {user.name}
                    {user.is_staff && <><br /><small className="text-secondary">Administrator</small></>}
                  </span>
                </li>
                <li><hr className="dropdown-divider" /></li>
                <li><Link className="dropdown-item" to="/profile">Profile</Link></li>
                <li><a className="dropdown-item" href="#!" onClick={doLogout}>Logout</a></li>
              </ul>
            </div>
          </div>
        </header>

        <main className="p-3 p-lg-4">
          <FlashList />
          <Outlet />
        </main>
      </div>
    </div>
  );
}