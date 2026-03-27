import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import connectDB from "./config/db.js";
import User from "./models/User.js";
import Health from "./models/Health.js";
import Alert from "./models/Alert.js";

dotenv.config();

const seed = async () => {
  try {
    await connectDB();

    await Promise.all([User.deleteMany({}), Health.deleteMany({}), Alert.deleteMany({})]);

    const passwordHash = await bcrypt.hash("Password123!", 10);

    const [careManager, parent, child] = await User.create([
      {
        name: "Care Manager Demo",
        email: "care_manager@example.com",
        password: passwordHash,
        role: "care_manager",
      },
      {
        name: "Parent Demo",
        email: "parent@example.com",
        password: passwordHash,
        role: "parent",
      },
      {
        name: "Child Demo",
        email: "child@example.com",
        password: passwordHash,
        role: "child",
      }
    ]);

    const now = Date.now();
    const healthDocs = [
      {
        patientId: parent._id,
        heartRate: 72,
        oxygen: 97,
        bpSystolic: 122,
        bpDiastolic: 81,
        createdAt: new Date(now - 1000 * 60 * 60 * 24 * 3)
      },
      {
        patientId: parent._id,
        heartRate: 118,
        oxygen: 95,
        bpSystolic: 146,
        bpDiastolic: 92,
        createdAt: new Date(now - 1000 * 60 * 60 * 24 * 2)
      },
      {
        patientId: parent._id,
        heartRate: 66,
        oxygen: 89,
        bpSystolic: 138,
        bpDiastolic: 88,
        createdAt: new Date(now - 1000 * 60 * 60 * 24)
      },
      {
        patientId: parent._id,
        heartRate: 75,
        oxygen: 96,
        bpSystolic: 126,
        bpDiastolic: 84,
        createdAt: new Date(now - 1000 * 60 * 60 * 6)
      }
    ];
    await Health.insertMany(healthDocs);

    const alertDocs = [
      {
        patientId: parent._id,
        message: "Heart rate out of range (118 bpm).",
        severity: "warning",
        createdAt: new Date(now - 1000 * 60 * 60 * 24 * 2 + 1000)
      },
      {
        patientId: parent._id,
        message: "Blood pressure high (146/92).",
        severity: "warning",
        createdAt: new Date(now - 1000 * 60 * 60 * 24 * 2 + 2000)
      },
      {
        patientId: parent._id,
        message: "Oxygen level critical (89%).",
        severity: "critical",
        createdAt: new Date(now - 1000 * 60 * 60 * 24 + 1000)
      },
      {
        patientId: parent._id,
        message: "Emergency triggered",
        severity: "critical",
        createdAt: new Date(now - 1000 * 60 * 60 * 12)
      }
    ];
    await Alert.insertMany(alertDocs);

    console.log("Seed complete.");
    console.log("Users:");
    console.log(`Care Manager: care_manager@example.com / Password123! (${careManager._id})`);
    console.log(`Parent: parent@example.com / Password123! (${parent._id})`);
    console.log(`Child: child@example.com / Password123! (${child._id})`);
    process.exit(0);
  } catch (error) {
    console.error("Seed failed:", error.message);
    process.exit(1);
  }
};

seed();
