// backend/server.js
import jwt from "jsonwebtoken";
import express from "express";
import dotenv from "dotenv";
dotenv.config();

console.log("OPENAI key loaded:", !!process.env.OPENAI_API_KEY);
console.log("ENV LOAD: NODE_ENV=", process.env.NODE_ENV || "(unset)");
console.log("ENV LOAD: MONGO_URI=", process.env.MONGO_URI || "(unset)");

import mongoose from "mongoose";
import cors from "cors";
import conversationRoutes from "./routes/conversationRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import aiRoutes from "./routes/aiRoutes.js";
import { protect } from "./middleware/authMiddleware.js";
import path from "path";

const app = express();

// parsers
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// serve static files (avatars etc.)
app.use(express.static(path.join(process.cwd(), "public")));

// CORS - allow local frontend and ensure Authorization header is allowed/exposed
const corsOptions = {
  origin: "http://localhost:3000",
  credentials: true,
  exposedHeaders: ["Authorization"],
  allowedHeaders: ["Content-Type", "Authorization"],
};
app.use(cors(corsOptions));

// Connect MongoDB
mongoose
  .connect(process.env.MONGO_URI || "mongodb://127.0.0.1:27017/smartuser", {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  })
  .then(() => console.log("✅ MongoDB connected"))
  .catch((err) => console.error("❌ MongoDB error:", err.message));

// Dev helper: get a temporary admin token for testing
app.get("/api/auth/dev-token", (req, res) => {
  const payload = { id: "dev-admin", isAdmin: true };
  const secret = process.env.JWT_SECRET || "dev-secret";
  const token = jwt.sign(payload, secret, { expiresIn: "30d" });
  res.json({
    token,
    note: "Use this token in Authorization: Bearer <token> header for admin routes",
  });
});

// Mount user routes
app.use("/api/users", userRoutes);

// Mount AI routes (protected)
app.use("/api/ai", protect, aiRoutes);

// Mount admin routes (protected)
app.use("/api/admin", protect, adminRoutes);

// conversations routes (if conversationRoutes expects protect internally, keep it there)
app.use("/api/conversations", conversationRoutes);

// Default route (keeps JSON)
app.get("/", (req, res) => {
  res.json({ message: "Server is running fine 🚀" });
});

/**
 * 404 JSON handler — catches unmatched routes
 */
app.use((req, res, next) => {
  res.status(404).json({ message: "Not Found" });
});

/**
 * Global error handler that always returns JSON
 */
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  const status = res.statusCode && res.statusCode !== 200 ? res.statusCode : 500;
  console.error("Global error handler:", err && err.stack ? err.stack : err);
  res.status(status).json({
    message: err && err.message ? err.message : "Internal Server Error",
    ...(process.env.NODE_ENV !== "production" ? { stack: err.stack } : {}),
  });
});

// Start server
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`✅ Server running on port ${PORT}`));
