import mongoose from "mongoose";

const healthSchema = new mongoose.Schema(
  {
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    heartRate: { type: Number, required: true, min: 0 },
    oxygen: { type: Number, required: true, min: 0, max: 100 },
    bpSystolic: { type: Number, required: true, min: 0 },
    bpDiastolic: { type: Number, required: true, min: 0 },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  },
);

const Health = mongoose.model("Health", healthSchema);

export default Health;
