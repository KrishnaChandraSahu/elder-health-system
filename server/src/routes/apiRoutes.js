import express from "express";
import nodemailer from "nodemailer";
import Health from "../models/Health.js";
import Alert from "../models/Alert.js";
import User from "../models/User.js";
import { z } from "zod";
import authMiddleware from "../middleware/auth.js";
import permitRoles from "../middleware/roles.js";

let transporter;

nodemailer
  .createTestAccount()
  .then((account) => {
    transporter = nodemailer.createTransport({
      host: account.smtp.host,
      port: account.smtp.port,
      secure: account.smtp.secure,
      auth: {
        user: account.user,
        pass: account.pass,
      },
    });
    console.log("Nodemailer ready");
  })
  .catch(() => {});

const router = express.Router();
const normalizeRole = (role = "") =>
  role
    .toString()
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_");

const buildHealthAlerts = ({
  heartRate,
  oxygen,
  bpSystolic,
  bpDiastolic,
  patientId,
}) => {
  const alerts = [];

  if (heartRate < 50 || heartRate > 110) {
    alerts.push({
      patientId,
      message: `Heart rate abnormal (${heartRate})`,
      severity: "warning",
    });
  }

  if (oxygen < 92) {
    alerts.push({
      patientId,
      message: `Oxygen critical (${oxygen})`,
      severity: "critical",
    });
  }

  if (bpSystolic > 140 || bpDiastolic > 90) {
    alerts.push({
      patientId,
      message: `BP high (${bpSystolic}/${bpDiastolic})`,
      severity: "warning",
    });
  }

  return alerts;
};

const healthSchema = z.object({
  patientId: z.string().min(1),
  heartRate: z.number(),
  oxygen: z.number(),
  bpSystolic: z.number(),
  bpDiastolic: z.number(),
});

const healthUpdateSchema = healthSchema.omit({ patientId: true });

router.get(
  "/patients",
  authMiddleware,
  permitRoles("care_manager", "parent", "child"),
  async (_req, res) => {
    try {
      const users = await User.find({}, { _id: 1, name: 1, email: 1, role: 1 }).sort({
        createdAt: -1,
      });
      const patients = users.filter((user) => {
        const normalizedRole = normalizeRole(user.role);
        return normalizedRole === "parent" || normalizedRole === "child";
      });

      res.json(patients);
    } catch {
      res.status(500).json({ message: "Failed to fetch patients" });
    }
  },
);

router.post(
  "/health",
  authMiddleware,
  permitRoles("care_manager"),
  async (req, res) => {
    try {
      const data = healthSchema.parse(req.body);

      const record = await Health.create(data);

      const alerts = buildHealthAlerts(data);
      const createdAlerts = alerts.length ? await Alert.insertMany(alerts) : [];

      req.io.emit("newHealthData", record);

      for (const alert of createdAlerts) {
        req.io.emit("newAlert", alert);

        if (alert.severity === "critical" && transporter) {
          await transporter.sendMail({
            from: "noreply@elderhealth.com",
            to: "caremanager@example.com",
            subject: "CRITICAL ALERT",
            text: alert.message,
          });
        }
      }

      res.status(201).json({ record, alerts: createdAlerts });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res
          .status(400)
          .json({ message: "Validation error", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to save health data" });
    }
  },
);

router.put(
  "/health/:id",
  authMiddleware,
  permitRoles("care_manager"),
  async (req, res) => {
    try {
      const payload = healthUpdateSchema.parse(req.body);
      const updatedRecord = await Health.findByIdAndUpdate(req.params.id, payload, {
        new: true,
        runValidators: true,
      });

      if (!updatedRecord) {
        return res.status(404).json({ message: "Health record not found" });
      }

      req.io.emit("newHealthData", updatedRecord);
      return res.json({ record: updatedRecord });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res
          .status(400)
          .json({ message: "Validation error", errors: error.errors });
      }
      return res.status(500).json({ message: "Failed to update health data" });
    }
  },
);

router.delete(
  "/health/:id",
  authMiddleware,
  permitRoles("care_manager"),
  async (req, res) => {
    try {
      const deletedRecord = await Health.findByIdAndDelete(req.params.id);
      if (!deletedRecord) {
        return res.status(404).json({ message: "Health record not found" });
      }

      return res.json({ message: "Health record deleted" });
    } catch {
      return res.status(500).json({ message: "Failed to delete health data" });
    }
  },
);

router.delete(
  "/health/clear/:patientId",
  authMiddleware,
  permitRoles("care_manager"),
  async (req, res) => {
    try {
      const { patientId } = req.params;
      await Health.deleteMany({ patientId });
      return res.json({ message: "Health history cleared" });
    } catch {
      return res.status(500).json({ message: "Failed to clear health history" });
    }
  },
);

router.delete(
  "/alerts/clear/:patientId",
  authMiddleware,
  permitRoles("care_manager", "parent"),
  async (req, res) => {
    try {
      const { patientId } = req.params;
      await Alert.deleteMany({ patientId });
      return res.json({ message: "Alert history cleared" });
    } catch {
      return res.status(500).json({ message: "Failed to clear alert history" });
    }
  },
);

router.get(
  "/patient/:id",
  authMiddleware,
  permitRoles("care_manager", "parent", "child"),
  async (req, res) => {
    try {
      const { from, to } = req.query;
      const query = { patientId: req.params.id };

      if (from || to) {
        query.createdAt = {};
        if (from) query.createdAt.$gte = new Date(from);
        if (to) query.createdAt.$lte = new Date(to);
      }

      const records = await Health.find(query).sort({ createdAt: -1 });

      res.json(records);
    } catch {
      res.status(500).json({ message: "Failed to fetch history" });
    }
  },
);

router.get(
  "/alerts",
  authMiddleware,
  permitRoles("care_manager", "parent"),
  async (req, res) => {
    try {
      const query = {};
      if (req.query.severity) {
        query.severity = req.query.severity.toLowerCase();
      }

      const alerts = await Alert.find(query).sort({ createdAt: -1 });

      res.json(alerts);
    } catch {
      res.status(500).json({ message: "Failed to fetch alerts" });
    }
  },
);

router.post(
  "/alerts/emergency",
  authMiddleware,
  permitRoles("parent"),
  async (req, res) => {
    try {
      const { patientId } = req.body;

      if (!patientId) {
        return res.status(400).json({ message: "patientId required" });
      }

      const alert = await Alert.create({
        patientId,
        message: "Emergency triggered",
        severity: "critical",
      });

      req.io.emit("newAlert", alert);

      if (transporter) {
        await transporter.sendMail({
          from: "noreply@elderhealth.com",
          to: "caremanager@example.com",
          subject: "EMERGENCY ALERT",
          text: "Emergency triggered",
        });
      }

      res.status(201).json({ alert });
    } catch {
      res.status(500).json({ message: "Failed to trigger emergency" });
    }
  },
);

export default router;
