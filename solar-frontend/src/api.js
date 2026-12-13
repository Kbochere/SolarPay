// Talks to the Django JSON API (Billing/api_urls.py) with a token.
const BASE = import.meta.env.VITE_API_URL || "";
const PREFIX = `${BASE}/api/v1`;

export const getToken = () => localStorage.getItem("token");
export const setToken = (t) =>
  t ? localStorage.setItem("token", t) : localStorage.removeItem("token");

async function request(path, { method = "GET", body, blob = false } = {}) {
  const isForm = body instanceof FormData;
  const headers = isForm ? {} : { "Content-Type": "application/json" };
  const token = getToken();
  if (token) headers.Authorization = `Token ${token}`;

  let res;
  try {
    res = await fetch(`${PREFIX}${path}`, {
      method,
      headers,
      body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
    });
  } catch {
    throw { status: 0, data: { detail: "Cannot reach the server. Is Django running?" } };
  }

  if (res.status === 401 && token) {
    setToken(null);
    window.dispatchEvent(new Event("solar-logout"));
  }
  if (!res.ok) {
    let data = {};
    try { data = await res.json(); } catch { /* not json */ }
    throw { status: res.status, data };
  }
  if (blob) return res.blob();
  return res.status === 204 ? null : res.json();
}

export const api = {
  login: (username, password) => request("/auth/login/", { method: "POST", body: { username, password } }),
  register: (data) => request("/auth/register/", { method: "POST", body: data }),
  logout: () => request("/auth/logout/", { method: "POST" }),
  me: () => request("/me/"),
  dashboard: () => request("/dashboard/"),
  customers: (q = "") => request(`/customers/?q=${encodeURIComponent(q)}`),
  addCustomer: (data) => request("/customers/", { method: "POST", body: data }),
  readings: () => request("/readings/"),
  addReading: (data) => request("/readings/", { method: "POST", body: data }),
  bills: (status = "") => request(`/bills/?status=${status}`),
  openBills: () => request("/bills/open/"),
  payments: (status = "") => request(`/payments/?status=${status}`),
  pay: (data) => request("/pay/", { method: "POST", body: data }),
  forecast: () => request("/forecast/"),
  reports: () => request("/reports/"),
  exportCsv: () => request("/reports/export/", { blob: true }),
  contact: (formData) => request("/contact/", { method: "POST", body: formData }),
  enquiries: (status = "") => request(`/enquiries/?status=${status}`),
  updateEnquiry: (id, data) => request(`/enquiries/${id}/`, { method: "PATCH", body: data }),
};

export const errorText = (e) =>
  e?.data?.detail || (e?.data?.errors ? "Please fix the errors below." : "Something went wrong.");