import axios from "axios";

/**
 * API base URL.
 *
 * REACT_APP_API_URL may be configured either as the server root
 * ("https://host") or including the API suffix ("https://host/api"). Both are
 * normalised to ".../api" so existing environment files keep working.
 * When unset we fall back to the CRA dev proxy / same-origin "/api".
 */
const raw = (process.env.REACT_APP_API_URL || "").trim().replace(/\/+$/, "");

export const API_URL = raw
  ? /\/api$/.test(raw)
    ? raw
    : `${raw}/api`
  : "/api";

/** Server origin, used for /uploads assets and Socket.IO. */
export const SERVER_URL = API_URL.replace(/\/api$/, "");

/** Resolves Cloudinary URLs, /uploads paths or bare filenames. */
export const getImageUrl = (value) => {
  if (!value) return "";
  if (/^https?:\/\//i.test(value)) return value;
  if (value.startsWith("/")) return `${SERVER_URL}${value}`;
  return `${SERVER_URL}/uploads/${value}`;
};

const API = axios.create({
  baseURL: API_URL,
  timeout: 30000,
});

// Attach the JWT to every request (JSON and multipart alike).
API.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Broadcast expired sessions so AuthContext can sign the user out cleanly.
API.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const url = error.config?.url || "";
    if (
      status === 401 &&
      !url.includes("/auth/login") &&
      !url.includes("/auth/register") &&
      localStorage.getItem("token")
    ) {
      window.dispatchEvent(new CustomEvent("auth:expired"));
    }
    return Promise.reject(error);
  }
);

export const getErrorMessage = (error, fallback = "Something went wrong. Please try again.") =>
  error?.response?.data?.error ||
  error?.response?.data?.message ||
  (error?.code === "ECONNABORTED" ? "Request timed out. Please try again." : null) ||
  error?.message ||
  fallback;

export default API;
