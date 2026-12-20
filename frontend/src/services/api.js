// Axios client. In dev the Vite proxy forwards /api to Flask (see vite.config.js).
import axios from "axios";

export const TOKEN_KEY = "sportiq_token";
const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || "/api", timeout: 15000 });

api.interceptors.request.use((cfg) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) cfg.headers.Authorization = `Bearer ${token}`;
  return cfg;
});

api.interceptors.response.use((r) => r, (err) => {
  const url = err.config?.url || "";
  if (err.response?.status === 401 && !url.includes("/login") && !url.includes("/register")) {
    localStorage.removeItem(TOKEN_KEY);
    window.dispatchEvent(new Event("sportiq:logout")); // AuthContext clears the user and ProtectedRoute redirects
  }
  return Promise.reject(err);
});

export const errMsg = (e) =>
  e.response?.data?.error || (e.request ? "Cannot reach the server. Check that the Flask backend is running." : e.message);
export const fieldErrors = (e) => e.response?.data?.fields || {};
export default api;
