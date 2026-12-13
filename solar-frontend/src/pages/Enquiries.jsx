import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { api } from "../api.js";
import { useLoad, fmtDateTime } from "../hooks.js";
import { ErrorBox, Loading } from "../components/Ui.jsx";
import { useFlash } from "../flash.jsx";

const STATUS = [["new", "New"], ["in_progress", "In progress"], ["resolved", "Resolved"]];
const badge = (s) => (s === "resolved" ? "paid" : s === "in_progress" ? "unpaid" : "overdue");

/** Administrators read the messages sent from the contact form and mark their progress. */
export default function Enquiries() {
  const [params, setParams] = useSearchParams();
  const status = params.get("status") || "";
  const [tick, setTick] = useState(0);
  const { data, loading, error } = useLoad(() => api.enquiries(status), [status, tick]);
  const flash = useFlash();

  if (loading && !data) return <Loading />;
  if (error) return <ErrorBox text={error} />;

  const save = async (e, id) => {
    e.preventDefault();
    const f = new FormData(e.target);
    try {
      await api.updateEnquiry(id, { status: f.get("status"), admin_note: f.get("admin_note") });
      flash("success", "Enquiry updated.");
      setTick(tick + 1);
    } catch { flash("danger", "Could not save."); }
  };

  const tab = (value, label, n) => (
    <button key={value} type="button"
            className={`btn btn-outline-soft ${status === value ? "active" : ""}`}
            onClick={() => setParams(value ? { status: value } : {})}>
      {label}{n !== undefined ? ` (${n})` : ""}
    </button>
  );

  return (
    <>
      <div className="d-flex gap-2 flex-wrap mb-3">
        {tab("", "All")}
        {STATUS.map(([v, t]) => tab(v, t, data.counts[v]))}
      </div>

      {data.items.length === 0 && (
        <div className="card"><div className="card-body text-secondary">No messages yet.</div></div>
      )}

      {data.items.map((m) => (
        <div className="card mb-3" key={m.id}><div className="card-body">
          <div className="d-flex justify-content-between flex-wrap gap-2 mb-2">
            <div>
              <h6 className="mb-0">{m.subject}</h6>
              <small className="text-secondary">
                {m.full_name} &middot; <a href={`mailto:${m.email}`}>{m.email}</a>
                {m.phone_number && <> &middot; {m.phone_number}</>}
                {m.company && <> &middot; {m.company}</>}
              </small>
            </div>
            <div className="text-end">
              <span className={`badge rounded-pill status status-${badge(m.status)}`}>
                {STATUS.find(([v]) => v === m.status)?.[1]}
              </span>
              <div className="small text-secondary mt-1">{fmtDateTime(m.created_at)}</div>
            </div>
          </div>
          <div className="mb-2">
            <span className="pill me-1">{m.reason_label}</span>
            <span className="pill me-1">Urgency: {m.urgency}</span>
            <span className="pill me-1">Reply by {m.preferred_contact}</span>
            {m.reference && <span className="pill">Ref: {m.reference}</span>}
          </div>
          <p className="mb-2" style={{ whiteSpace: "pre-line" }}>{m.message}</p>
          {m.attachment && (
            <p className="mb-2"><i className="bi bi-paperclip" /> <a href={m.attachment} target="_blank" rel="noreferrer">Attachment</a></p>
          )}
          <form className="row g-2 align-items-end" onSubmit={(e) => save(e, m.id)}>
            <div className="col-md-3">
              <label className="form-label">Status</label>
              <select className="form-select" name="status" defaultValue={m.status}>
                {STATUS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
              </select>
            </div>
            <div className="col-md-7">
              <label className="form-label">Your note (only admins see it)</label>
              <input className="form-control" name="admin_note" defaultValue={m.admin_note} />
            </div>
            <div className="col-md-2"><button className="btn btn-solar w-100" type="submit">Save</button></div>
          </form>
        </div></div>
      ))}
    </>
  );
}