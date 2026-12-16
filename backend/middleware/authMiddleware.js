const jwt = require("jsonwebtoken");
const pool = require("../config/db");

/**
 * Single source of truth for the signing secret.
 * The server refuses to start without it (see server.js), so a token can never
 * be signed with one secret and verified with another.
 */
const getSecret = () => process.env.JWT_SECRET;

const readToken = (req) => {
  const header = req.headers.authorization || "";
  if (header.startsWith("Bearer ")) return header.slice(7).trim();
  return null;
};

/**
 * Verifies the JWT and re-loads the user from the database.
 * Re-loading means a deleted user or a role change takes effect immediately,
 * and `req.user` is always the authoritative record.
 */
const protect = async (req, res, next) => {
  const token = readToken(req);
  if (!token) {
    return res.status(401).json({ error: "Authentication required" });
  }

  try {
    const decoded = jwt.verify(token, getSecret());
    const result = await pool.query(
      "SELECT id, name, email, phone, role, created_at FROM users WHERE id = $1",
      [decoded.id]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ error: "Account no longer exists" });
    }

    req.user = result.rows[0];
    return next();
  } catch (err) {
    if (err.name === "TokenExpiredError") {
      return res.status(401).json({ error: "Session expired, please sign in again" });
    }
    return res.status(401).json({ error: "Invalid or expired token" });
  }
};

/** Attaches req.user when a valid token is present, but never rejects. */
const optionalAuth = async (req, _res, next) => {
  const token = readToken(req);
  if (!token) return next();

  try {
    const decoded = jwt.verify(token, getSecret());
    const result = await pool.query(
      "SELECT id, name, email, phone, role FROM users WHERE id = $1",
      [decoded.id]
    );
    if (result.rows[0]) req.user = result.rows[0];
  } catch (_err) {
    /* ignore - anonymous request */
  }
  return next();
};

/** Role guard. Use after protect(). */
const requireRole = (...roles) => (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ error: "Authentication required" });
  }
  if (!roles.includes(req.user.role)) {
    return res.status(403).json({ error: "You do not have access to this resource" });
  }
  return next();
};

const signToken = (user) =>
  jwt.sign({ id: user.id, role: user.role }, getSecret(), {
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  });

module.exports = protect;
module.exports.protect = protect;
module.exports.optionalAuth = optionalAuth;
module.exports.requireRole = requireRole;
module.exports.signToken = signToken;
