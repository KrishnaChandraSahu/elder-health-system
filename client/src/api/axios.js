import axios from "axios";

// `VITE_API_URL` is expected to be the backend origin (e.g. `http://localhost:5000`).
// The Express API is mounted under `/api`, so we append it for axios calls only.
const apiOrigin = (import.meta.env.VITE_API_URL || "http://localhost:5000")
  .toString()
  .replace(/\/+$/, "");

const apiBaseURL = apiOrigin.endsWith("/api")
  ? apiOrigin
  : `${apiOrigin}/api`;

const api = axios.create({
  baseURL: apiBaseURL,
  withCredentials: true,
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error),
);

export default api;
