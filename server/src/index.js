import dotenv from "dotenv";
import express from "express";
import cors from "cors";
import rateLimit from "express-rate-limit";
import connectDB from "./config/db.js";
import authRoutes from "./routes/authRoutes.js";
import apiRoutes from "./routes/apiRoutes.js";
import http from "http";
import { Server } from "socket.io";

dotenv.config();
connectDB();

const app = express();
const server = http.createServer(app);

// ✅ ADD YOUR RENDER FRONTEND URL HERE
const defaultClientOrigins = [
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "https://elder-health-ui.onrender.com" // 🔥 IMPORTANT FIX
];

const configuredClientOrigins = (process.env.CLIENT_URL || "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const allowedOrigins = configuredClientOrigins.length
  ? configuredClientOrigins
  : defaultClientOrigins;

// ✅ Improved CORS handler
const corsOriginHandler = (origin, callback) => {
  if (!origin) return callback(null, true);

  if (allowedOrigins.includes(origin)) {
    return callback(null, true);
  }

  console.log("❌ Blocked by CORS:", origin);
  return callback(new Error(`CORS blocked for origin: ${origin}`));
};

// ✅ Socket.io CORS
const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    methods: ["GET", "POST", "PUT", "DELETE"],
    credentials: true,
  },
});

// ✅ Express CORS (MAIN FIX)
app.use(
  cors({
    origin: corsOriginHandler,
    credentials: true,
  })
);

app.use(express.json());

// ✅ Rate limiters
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: Number(process.env.AUTH_RATE_LIMIT_MAX || 300),
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: {
    message: "Too many requests from this IP, please try again later.",
  },
});

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: Number(process.env.API_RATE_LIMIT_MAX || 2000),
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    message: "Too many requests from this IP, please try again later.",
  },
});

app.use("/api", apiLimiter);
app.use("/auth", authLimiter);
app.use("/api/auth", authLimiter);

// ✅ Attach socket to request
app.use((req, res, next) => {
  req.io = io;
  next();
});

// ✅ Test route
app.get("/", (_req, res) => {
  res.json({ message: "Elder Health Monitoring API is running." });
});

// ✅ Routes
app.use("/auth", authRoutes);
app.use("/api/auth", authRoutes);
app.use("/api", apiRoutes);

// ✅ Error handler
app.use((err, _req, res, _next) => {
  console.error(err.stack);
  res.status(err.status || 500).json({
    message: err.message || "Internal server error",
  });
});

const PORT = process.env.PORT || 5000;

server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
