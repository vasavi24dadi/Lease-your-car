require("dotenv").config();

const express = require("express");
const cors = require("cors");
const http = require("http");
const path = require("path");
const jwt = require("jsonwebtoken");
const multer = require("multer");
const { Server } = require("socket.io");

const pool = require("./config/db");
const { checkConnection } = require("./config/db");

// ---------------------------------------------------------------------------
// Config validation - fail fast instead of signing with a guessable secret.
// ---------------------------------------------------------------------------
if (!process.env.JWT_SECRET) {
  console.error(
    "[startup] JWT_SECRET is not set. Add it to the environment before starting the server."
  );
  process.exit(1);
}
if (process.env.JWT_SECRET.length < 16) {
  console.warn("[startup] JWT_SECRET is short; use a long random value in production.");
}

// CORS allowlist: comma-separated FRONTEND_URL plus localhost in development.
const allowedOrigins = [
  ...(process.env.FRONTEND_URL || "").split(",").map((s) => s.trim()).filter(Boolean),
  ...(process.env.NODE_ENV === "production"
    ? []
    : ["http://localhost:3000", "http://127.0.0.1:3000"]),
];

const corsOrigin = (origin, callback) => {
  // Allow server-to-server tools (curl, health checks) that send no Origin.
  if (!origin) return callback(null, true);
  if (allowedOrigins.length === 0) return callback(null, true);
  if (allowedOrigins.includes(origin)) return callback(null, true);
  return callback(new Error("Not allowed by CORS"));
};

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: { origin: corsOrigin, methods: ["GET", "POST"], credentials: true },
});

// ---------------------------------------------------------------------------
// Socket.IO authentication: verify JWT, then join the user's private room.
// ---------------------------------------------------------------------------
io.use((socket, next) => {
  try {
    const header = socket.handshake.headers.authorization || "";
    const token =
      socket.handshake.auth?.token ||
      (header.startsWith("Bearer ") ? header.slice(7) : null);

    if (!token) return next(new Error("unauthorized"));

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    socket.userId = decoded.id;
    socket.role = decoded.role;
    return next();
  } catch (_err) {
    return next(new Error("unauthorized"));
  }
});

io.on("connection", (socket) => {
  if (socket.userId) socket.join(`user-${socket.userId}`);

  // Legacy client emit("join", userId) - only allow joining your own room.
  socket.on("join", (userId) => {
    if (Number(userId) === Number(socket.userId)) {
      socket.join(`user-${socket.userId}`);
    }
  });

  socket.on("disconnect", () => {});
});

// Make io available to every controller via req.io and req.app.get("io").
app.set("io", io);
app.use((req, _res, next) => {
  req.io = io;
  next();
});

app.use(
  cors({
    origin: corsOrigin,
    credentials: true,
    exposedHeaders: ["X-Total-Count", "X-Page", "X-Limit"],
  })
);
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// Routes
const userRoutes = require("./routes/userRoutes");
const carRoutes = require("./routes/carRoutes");
const bookingRoutes = require("./routes/bookingRoutes");
const chatRoutes = require("./routes/chatRoutes");
const ratingRoutes = require("./routes/ratingRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const savedCarRoutes = require("./routes/savedCarRoutes");
const testRoutes = require("./routes/testRoutes");

app.get("/", (_req, res) => {
  res.json({ message: "Server is running!" });
});

app.get("/api/health", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ status: "ok", database: "connected" });
  } catch (err) {
    res.status(503).json({ status: "degraded", database: "unreachable" });
  }
});

app.use("/api/auth", userRoutes);
app.use("/api/cars", carRoutes);
app.use("/api/bookings", bookingRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/ratings", ratingRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/saved-cars", savedCarRoutes);
app.use("/api", testRoutes);

// 404 for any unmatched API route (JSON, not Express HTML).
app.use("/api", (_req, res) => {
  res.status(404).json({ error: "Endpoint not found" });
});

// ---------------------------------------------------------------------------
// Central error handler
// ---------------------------------------------------------------------------
// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  if (err instanceof multer.MulterError) {
    const message =
      err.code === "LIMIT_FILE_SIZE"
        ? "Image is too large (max 5MB)"
        : err.code === "LIMIT_FILE_COUNT" || err.code === "LIMIT_UNEXPECTED_FILE"
        ? "Too many images or unexpected field"
        : err.message;
    return res.status(400).json({ error: message });
  }

  if (err.message === "Only JPG, PNG, GIF, WEBP or AVIF images are allowed") {
    return res.status(400).json({ error: err.message });
  }

  if (err.message === "Not allowed by CORS") {
    return res.status(403).json({ error: "Origin not allowed" });
  }

  const status = err.status || err.statusCode || 500;
  if (status >= 500) {
    console.error("[error]", err);
  }
  const payload = { error: status >= 500 ? "Something went wrong on the server" : err.message };
  if (status >= 500 && process.env.NODE_ENV !== "production" && err.message) {
    payload.detail = err.message;
  }
  return res.status(status).json(payload);
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  checkConnection();
});

module.exports = { app, server, io };
