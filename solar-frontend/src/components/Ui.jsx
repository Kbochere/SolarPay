import { Link } from "react-router-dom";

export const Status = ({ value }) => (
  <span className={`badge rounded-pill status status-${value}`}>
    {value ? value[0].toUpperCase() + value.slice(1) : ""}
  </span>
);

export const Loading = () => (
  <div className="text-secondary py-5 text-center">
    <div className="spinner-border spinner-border-sm me-2" role="status" /> Loading...
  </div>
);

export const ErrorBox = ({ text }) => (text ? <div className="alert alert-danger">{text}</div> : null);

export const Empty = ({ cols, text = "Nothing here yet." }) => (
  <tr><td colSpan={cols} className="text-secondary">{text}</td></tr>
);

/** Renders one form field with its API error messages. */
export function Field({ label, name, form, setForm, errors = {}, type = "text", options, help, ...rest }) {
  const err = errors[name] || [];
  const common = {
    id: name,
    name,
    className: options ? "form-select" : "form-control",
    value: form[name] ?? "",
    onChange: (e) => setForm({ ...form, [name]: e.target.value }),
    ...rest,
  };
  return (
    <div className="mb-3">
      <label className="form-label" htmlFor={name}>{label}</label>
      {options ? (
        <select {...common}>
          {options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
        </select>
      ) : (
        <input type={type} {...common} />
      )}
      {help && <div className="form-text">{help}</div>}
      {err.map((e, i) => <div key={i} className="text-danger small mt-1">{e}</div>)}
    </div>
  );
}

export const BackLink = ({ to, children }) => (
  <Link className="btn btn-outline-soft" to={to}>{children}</Link>
);