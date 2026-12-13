import { useState } from "react";
import { api, errorText } from "../api.js";

const REASONS = [
  ["billing", "Billing"], ["technical", "Technical issue"], ["general", "General enquiry"],
  ["complaint", "Complaint"], ["other", "Other"],
];
const EMPTY = {
  full_name: "", email: "", phone_number: "", company: "",
  reason: "general", subject: "", reference: "",
  message: "", urgency: "normal", preferred_contact: "email",
  consent: false, website: "",           // "website" is the hidden anti-spam trap
};
const MAX_MB = 5;

/** Public contact form shown at the bottom of the landing page. */
export default function ContactForm() {
  const [form, setForm] = useState(EMPTY);
  const [file, setFile] = useState(null);
  const [errors, setErrors] = useState({});
  const [done, setDone] = useState("");
  const [fail, setFail] = useState("");
  const [busy, setBusy] = useState(false);

  const set = (name) => (e) => setForm({ ...form, [name]: e.target.value });
  const err = (name) => (errors[name] || []).map((m, i) => <div key={i} className="text-danger small mt-1">{m}</div>);

  const pickFile = (e) => {
    const f = e.target.files[0];
    if (!f) return setFile(null);
    const ok = /\.(pdf|png|jpe?g)$/i.test(f.name);
    if (!ok) { setErrors({ ...errors, attachment: ["Only PDF, PNG or JPG files are allowed."] }); e.target.value = ""; return; }
    if (f.size > MAX_MB * 1024 * 1024) { setErrors({ ...errors, attachment: [`The file must be smaller than ${MAX_MB} MB.`] }); e.target.value = ""; return; }
    setErrors({ ...errors, attachment: [] });
    setFile(f);
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setErrors({}); setDone(""); setFail("");
    const data = new FormData();
    Object.entries(form).forEach(([k, v]) => {
      if (k === "consent") { if (v) data.append(k, "on"); } else data.append(k, v);
    });
    if (file) data.append("attachment", file);
    try {
      const res = await api.contact(data);
      setDone(res.detail);
      setForm(EMPTY); setFile(null);
      document.getElementById("attachment")?.value && (document.getElementById("attachment").value = "");
    } catch (ex) {
      setErrors(ex.data?.errors || {});
      setFail(ex.data?.errors ? "Please fix the errors below." : errorText(ex));
    } finally { setBusy(false); }
  };

  return (
    <section className="contact-section" id="contact">
      <div className="container py-5">
        <div className="row justify-content-center">
          <div className="col-xl-9">
            <h2 className="mb-1">Contact us</h2>
            <p className="text-secondary mb-4">
              Questions about your bill, a technical problem or anything else? Send us a message and we will reply.
            </p>
            {done && <div className="alert alert-success">{done}</div>}
            {fail && <div className="alert alert-danger">{fail}</div>}

            <div className="card"><div className="card-body p-4">
              <form onSubmit={submit} noValidate>
                <h6 className="text-secondary mb-3"><i className="bi bi-person" /> 1. Your details</h6>
                <div className="row">
                  <div className="col-md-6 mb-3">
                    <label className="form-label" htmlFor="full_name">Full name *</label>
                    <input id="full_name" className="form-control" value={form.full_name} onChange={set("full_name")} />
                    {err("full_name")}
                  </div>
                  <div className="col-md-6 mb-3">
                    <label className="form-label" htmlFor="email">Email *</label>
                    <input id="email" type="email" className="form-control" value={form.email} onChange={set("email")} />
                    {err("email")}
                  </div>
                  <div className="col-md-6 mb-3">
                    <label className="form-label" htmlFor="phone_number">Phone number</label>
                    <input id="phone_number" className="form-control" placeholder="07XXXXXXXX" value={form.phone_number} onChange={set("phone_number")} />
                    {err("phone_number")}
                  </div>
                  <div className="col-md-6 mb-3">
                    <label className="form-label" htmlFor="company">Company / account ID</label>
                    <input id="company" className="form-control" value={form.company} onChange={set("company")} />
                    {err("company")}
                  </div>
                </div>

                <h6 className="text-secondary mb-3 mt-2"><i className="bi bi-chat-left-text" /> 2. What is it about?</h6>
                <div className="row">
                  <div className="col-md-5 mb-3">
                    <label className="form-label" htmlFor="reason">Reason *</label>
                    <select id="reason" className="form-select" value={form.reason} onChange={set("reason")}>
                      {REASONS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
                    </select>
                    {err("reason")}
                  </div>
                  <div className="col-md-7 mb-3">
                    <label className="form-label" htmlFor="subject">Subject *</label>
                    <input id="subject" className="form-control" value={form.subject} onChange={set("subject")} />
                    {err("subject")}
                  </div>
                  {form.reason === "billing" && (
                    <div className="col-12 mb-3">
                      <label className="form-label" htmlFor="reference">Invoice / reference number</label>
                      <input id="reference" className="form-control" value={form.reference} onChange={set("reference")} />
                      {err("reference")}
                    </div>
                  )}
                </div>

                <h6 className="text-secondary mb-3 mt-2"><i className="bi bi-envelope" /> 3. Your message</h6>
                <div className="mb-1">
                  <label className="form-label" htmlFor="message">Message *</label>
                  <textarea id="message" rows="5" maxLength={2000} className="form-control" value={form.message} onChange={set("message")} />
                  {err("message")}
                </div>
                <div className="text-end small text-secondary mb-3">{form.message.length} / 2000</div>
                <div className="mb-3">
                  <label className="form-label" htmlFor="attachment">Attachment</label>
                  <input id="attachment" type="file" accept=".pdf,.png,.jpg,.jpeg" className="form-control" onChange={pickFile} />
                  <div className="form-text">Optional. PDF, PNG or JPG, up to 5 MB.</div>
                  {err("attachment")}
                </div>

                <h6 className="text-secondary mb-3 mt-2"><i className="bi bi-flag" /> 4. How should we reply?</h6>
                <div className="row">
                  <div className="col-md-6 mb-3">
                    <label className="form-label" htmlFor="urgency">Urgency</label>
                    <select id="urgency" className="form-select" value={form.urgency} onChange={set("urgency")}>
                      <option value="low">Low</option><option value="normal">Normal</option><option value="high">High</option>
                    </select>
                  </div>
                  <div className="col-md-6 mb-3">
                    <label className="form-label" htmlFor="preferred_contact">Preferred contact method</label>
                    <select id="preferred_contact" className="form-select" value={form.preferred_contact} onChange={set("preferred_contact")}>
                      <option value="email">Email</option><option value="phone">Phone</option>
                    </select>
                  </div>
                </div>
                <div className="form-check mb-3">
                  <input id="consent" type="checkbox" className="form-check-input" checked={form.consent}
                         onChange={(e) => setForm({ ...form, consent: e.target.checked })} />
                  <label className="form-check-label" htmlFor="consent">I agree to be contacted about this enquiry *</label>
                  {err("consent")}
                </div>

                {/* anti-spam trap: people never see this box, bots fill it in */}
                <div className="hp-field" aria-hidden="true">
                  <label htmlFor="website">Leave this field empty</label>
                  <input id="website" tabIndex="-1" autoComplete="off" value={form.website} onChange={set("website")} />
                </div>

                <button className="btn btn-solar btn-lg px-4" type="submit" disabled={busy}>
                  <i className="bi bi-send" /> {busy ? "Sending..." : "Send message"}
                </button>
              </form>
            </div></div>
          </div>
        </div>
      </div>
    </section>
  );
}