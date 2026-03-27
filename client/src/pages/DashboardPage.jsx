import { useEffect, useMemo, useState, useRef } from "react";
import toast from "react-hot-toast";
import { io } from "socket.io-client";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import api from "../api/axios.js";
import { useAuth } from "../context/AuthContext.jsx";
import Navbar from "../components/Navbar.jsx";
import LoadingSkeleton from "../components/LoadingSkeleton.jsx";
import { formatDateTime } from "../utils/format.js";
import { Bell } from "lucide-react";

const normalizeRole = (role = "") =>
  role
    .toString()
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_");

const DashboardPage = () => {
  const { user } = useAuth();
  const [patients, setPatients] = useState([]);
  const [patientsLoading, setPatientsLoading] = useState(false);
  const [patientId, setPatientId] = useState("");
  const initialSetRef = useRef(false);
  const [healthForm, setHealthForm] = useState({
    heartRate: "",
    oxygen: "",
    bpSystolic: "",
    bpDiastolic: "",
  });
  const [history, setHistory] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [alertsLoading, setAlertsLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [severityFilter, setSeverityFilter] = useState("All");
  const [historyFrom, setHistoryFrom] = useState("");
  const [historyTo, setHistoryTo] = useState("");
  const [editingRecordId, setEditingRecordId] = useState(null);
  const [showNotifications, setShowNotifications] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const userRole = normalizeRole(user?.role);
  const canManageHealth = userRole === "care_manager";
  const canEmergency = userRole === "parent";
  const canViewAlerts = userRole === "care_manager" || userRole === "parent";

  const fetchPatients = async () => {
    try {
      setPatientsLoading(true);
      const { data } = await api.get("/patients");
      setPatients(data || []);
      if (!patientId && data?.length > 0) {
        setPatientId(String(data[0]._id));
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to fetch patients");
    } finally {
      setPatientsLoading(false);
    }
  };

  const fetchHistory = async (id) => {
    if (!id) return;
    try {
      setHistoryLoading(true);
      const params = {};
      if (historyFrom) params.from = historyFrom;
      if (historyTo) params.to = historyTo;
      const { data } = await api.get(`/patient/${id}`, { params });
      setHistory(data || []);
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to fetch history");
    } finally {
      setHistoryLoading(false);
    }
  };

  const fetchAlerts = async () => {
    try {
      setAlertsLoading(true);
      const params = {};
      if (severityFilter !== "All") {
        params.severity = severityFilter.toLowerCase();
      }
      const { data } = await api.get("/alerts", { params });
      setAlerts(data || []);
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to fetch alerts");
    } finally {
      setAlertsLoading(false);
    }
  };

  useEffect(() => {
    fetchPatients();
  }, []);

  useEffect(() => {
    if (initialSetRef.current) return;
    
    const roleId = ((userRole === "parent" || userRole === "child") && user?.id) ? String(user.id) : null;
    
    if (roleId && !patientId && !patientsLoading) {
      setPatientId(roleId);
      initialSetRef.current = true;
    } else if (patientId) {
      // If patientId was already set by fetchPatients, mark it as done.
      initialSetRef.current = true;
    }
  }, [userRole, user, patientsLoading, patientId]);

  useEffect(() => {
    if (!canViewAlerts) {
      setAlerts([]);
      return;
    }
    fetchAlerts();
  }, [severityFilter, canViewAlerts]);

  useEffect(() => {
    if (!patientId) {
      setHistory([]);
      return;
    }
    fetchHistory(patientId);
  }, [patientId, historyFrom, historyTo]);

  useEffect(() => {
    // Socket.io listens on the backend origin (no `/api` prefix).
    const socketUrl = (import.meta.env.VITE_API_URL || "http://localhost:5000")
      .toString()
      .replace(/\/+$/, "")
      .replace(/\/api$/, "");
    const socket = io(socketUrl);

    socket.on("newHealthData", (data) => {
      if (String(data.patientId) === String(patientId)) {
        setHistory((prev) => [data, ...prev]);
      }
    });

    socket.on("newAlert", (alert) => {
      if (!canViewAlerts) return;
      if (userRole === "care_manager") {
        setUnreadCount((prev) => prev + 1);
      }
      setAlerts((prev) => [alert, ...prev]);
      if (
        severityFilter === "All" ||
        severityFilter.toLowerCase() === alert.severity
      ) {
        toast(`New ${alert.severity} alert`, { icon: "🚨" });
      }
    });

    return () => socket.disconnect();
  }, [patientId, severityFilter, canViewAlerts, userRole]);

  const handleHealthSubmit = async (e) => {
    e.preventDefault();
    if (!patientId) return toast.error("Patient ID required");

    try {
      setActionLoading(true);
      const payload = {
        heartRate: Number(healthForm.heartRate),
        oxygen: Number(healthForm.oxygen),
        bpSystolic: Number(healthForm.bpSystolic),
        bpDiastolic: Number(healthForm.bpDiastolic),
      };
      const hasInvalidNumbers = Object.values(payload).some(
        (value) => Number.isNaN(value),
      );
      if (hasInvalidNumbers) {
        toast.error("Please enter valid numeric health values");
        return;
      }
      if (editingRecordId) {
        await api.put(`/health/${editingRecordId}`, payload);
        toast.success("Health data updated");
      } else {
        await api.post("/health", {
          patientId,
          ...payload,
        });
        toast.success("Health data added");
      }
      setHealthForm({
        heartRate: "",
        oxygen: "",
        bpSystolic: "",
        bpDiastolic: "",
      });
      setEditingRecordId(null);
      fetchHistory(patientId);
      if (canViewAlerts) fetchAlerts();
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
          (editingRecordId ? "Failed to update data" : "Failed to add data"),
      );
    } finally {
      setActionLoading(false);
    }
  };

  const handleEditRecord = (record) => {
    setEditingRecordId(record._id);
    setHealthForm({
      heartRate: String(record.heartRate ?? ""),
      oxygen: String(record.oxygen ?? ""),
      bpSystolic: String(record.bpSystolic ?? ""),
      bpDiastolic: String(record.bpDiastolic ?? ""),
    });
  };

  const handleDeleteRecord = async (recordId) => {
    try {
      if (!window.confirm("Delete this health record?")) return;
      setActionLoading(true);
      await api.delete(`/health/${recordId}`);
      toast.success("Health data deleted");
      setHistory((prev) => prev.filter((item) => item._id !== recordId));
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to delete data");
    } finally {
      setActionLoading(false);
    }
  };

  const handleEmergency = async () => {
    if (!patientId) return toast.error("Patient ID required");

    try {
      if (!window.confirm("Trigger emergency alert?")) return;
      setActionLoading(true);
      await api.post("/alerts/emergency", { patientId });
      toast.success("Emergency triggered");
      if (canViewAlerts) fetchAlerts();
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed");
    } finally {
      setActionLoading(false);
    }
  };

  const handleClearHistory = async () => {
    if (!patientId) return toast.error("Patient ID required");
    if (!window.confirm("Are you sure you want to clear all health history for this patient? This cannot be undone.")) return;

    try {
      setActionLoading(true);
      await api.delete(`/health/clear/${patientId}`);
      toast.success("Health history cleared");
      setHistory([]);
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to clear history");
    } finally {
      setActionLoading(false);
    }
  };

  const handleClearAlerts = async () => {
    if (!patientId) return toast.error("Patient ID required");
    if (!window.confirm("Are you sure you want to clear all alerts for this patient?")) return;

    try {
      setActionLoading(true);
      await api.delete(`/alerts/clear/${patientId}`);
      toast.success("Alert history cleared");
      setAlerts([]);
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to clear alerts");
    } finally {
      setActionLoading(false);
    }
  };

  const chartData = useMemo(() => {
    return [...history]
      .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
      .map((r) => ({
        date: formatDateTime(r.createdAt),
        heartRate: r.heartRate,
        oxygen: r.oxygen,
        bpSystolic: r.bpSystolic,
        bpDiastolic: r.bpDiastolic,
      }));
  }, [history]);

  return (
    <div className="min-h-screen">
      <Navbar />
      <div className="max-w-6xl mx-auto p-4 space-y-6">
        <div className="glass-panel p-6 shadow-md">
          <h2 className="text-lg font-semibold mb-4 text-slate-800">Patient Monitoring Control</h2>
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1">
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">Target Patient ID</label>
              <select
                value={patientId}
                onChange={(e) => setPatientId(e.target.value)}
                className="w-full bg-white/60 border border-slate-200 rounded-lg px-4 py-2.5 mb-2 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all shadow-sm"
                disabled={patientsLoading}
              >
                <option value="">Select patient</option>
                {patients.map((patient) => (
                  <option key={patient._id} value={patient._id}>
                    {patient.name} ({patient.role.replace("_", " ")})
                  </option>
                ))}
              </select>
              {!patientsLoading && patients.length === 0 && (
                <p className="text-xs text-amber-700 mb-2">
                  No patients found in list. You can still enter a Patient ID manually.
                </p>
              )}
              <input
                value={patientId}
                onChange={(e) => setPatientId(e.target.value)}
                placeholder="Enter 24-char Patient ID..."
                className="w-full bg-white/60 border border-slate-200 rounded-lg px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all shadow-sm"
              />
            </div>
            <div className="flex items-end">
              <button 
                type="button"
                onClick={() => fetchHistory(patientId)}
                className="px-6 py-2.5 rounded-lg bg-slate-800 text-white font-medium hover:bg-slate-700 transition-all shadow-lg"
              >
                Sync Data
              </button>
              {canManageHealth && (
                <button 
                  type="button"
                  onClick={handleClearHistory}
                  disabled={actionLoading}
                  className="px-6 py-2.5 rounded-lg border border-red-200 text-red-600 font-medium hover:bg-red-50 transition-all"
                >
                  Clear History
                </button>
              )}
            </div>
          </div>
        </div>

        {canManageHealth && (
          <form
            onSubmit={handleHealthSubmit}
            className="grid grid-cols-2 gap-2"
          >
            <input
              placeholder="Heart Rate"
              value={healthForm.heartRate}
              onChange={(e) =>
                setHealthForm((p) => ({ ...p, heartRate: e.target.value }))
              }
            />
            <input
              placeholder="Oxygen"
              value={healthForm.oxygen}
              onChange={(e) =>
                setHealthForm((p) => ({ ...p, oxygen: e.target.value }))
              }
            />
            <input
              placeholder="BP Sys"
              value={healthForm.bpSystolic}
              onChange={(e) =>
                setHealthForm((p) => ({ ...p, bpSystolic: e.target.value }))
              }
            />
            <input
              placeholder="BP Dia"
              value={healthForm.bpDiastolic}
              onChange={(e) =>
                setHealthForm((p) => ({ ...p, bpDiastolic: e.target.value }))
              }
            />
            <button type="submit" disabled={actionLoading}>
              {editingRecordId ? "Update" : "Add"}
            </button>
            {editingRecordId && (
              <button
                type="button"
                disabled={actionLoading}
                onClick={() => {
                  setEditingRecordId(null);
                  setHealthForm({
                    heartRate: "",
                    oxygen: "",
                    bpSystolic: "",
                    bpDiastolic: "",
                  });
                }}
              >
                Cancel Edit
              </button>
            )}
          </form>
        )}

        {canEmergency && (
          <button
            type="button"
            onClick={handleEmergency}
            disabled={actionLoading}
            className="px-5 py-2.5 rounded-lg bg-red-600 text-white font-semibold hover:bg-red-700 transition-all shadow-lg shadow-red-500/30"
          >
            Emergency Alert
          </button>
        )}

        {userRole === "care_manager" && (
          <div className="glass-panel p-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-800">
                Notifications
              </h3>
              <div className="flex items-center gap-3">
                {canViewAlerts && (
                  <button
                    type="button"
                    onClick={handleClearAlerts}
                    disabled={actionLoading}
                    className="text-xs font-semibold text-red-600 hover:text-red-700 uppercase tracking-tight"
                  >
                    Clear All
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    const next = !showNotifications;
                    setShowNotifications(next);
                    if (next) setUnreadCount(0);
                  }}
                  className="relative p-2 rounded-full bg-slate-100 hover:bg-slate-200 transition-colors"
                  aria-label="Toggle notifications"
                >
                  <Bell className="w-5 h-5 text-slate-700" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-red-600 text-white text-xs flex items-center justify-center">
                      {unreadCount}
                    </span>
                  )}
                </button>
              </div>
            </div>
            {showNotifications && (
              <div className="mt-3 space-y-2">
                {alerts.length === 0 ? (
                  <p className="text-sm text-slate-500">No notifications yet.</p>
                ) : (
                  alerts.slice(0, 10).map((alert) => (
                    <div
                      key={alert._id}
                      className="p-2 rounded border border-slate-200 bg-white/80"
                    >
                      <p className="text-sm font-medium text-slate-700">
                        {alert.message}
                      </p>
                      <p className="text-xs text-slate-500">
                        {formatDateTime(alert.createdAt)}
                      </p>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )}

        {historyLoading ? (
          <LoadingSkeleton rows={4} columns={3} />
        ) : (
          <>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Line dataKey="heartRate" />
                <Line dataKey="oxygen" />
              </LineChart>
            </ResponsiveContainer>
            <div className="space-y-2 mt-4">
              {history.map((record) => (
                <div
                  key={record._id}
                  className="p-3 rounded border border-slate-200 bg-white/70 flex items-center justify-between gap-2"
                >
                  <span className="text-sm text-slate-700">
                    HR {record.heartRate} | O2 {record.oxygen} | BP {record.bpSystolic}/{record.bpDiastolic}
                  </span>
                  {canManageHealth && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleEditRecord(record)}
                        disabled={actionLoading}
                        className="px-2 py-1 rounded bg-blue-100 text-blue-700"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteRecord(record._id)}
                        disabled={actionLoading}
                        className="px-2 py-1 rounded bg-red-100 text-red-700"
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </>
        )}

        {alertsLoading ? (
          <LoadingSkeleton rows={4} columns={3} />
        ) : (
          alerts.map((a) => <div key={a._id}>{a.message}</div>)
        )}
      </div>
    </div>
  );
};

export default DashboardPage;
