const pool = require("../config/db");
const bcrypt = require("bcrypt");
const { signToken } = require("../middleware/authMiddleware");
const { createNotification } = require("../services/notify");
const {
  asyncHandler,
  badRequest,
  unauthorized,
  isEmail,
  isPhone,
} = require("../utils/helpers");

const PUBLIC_USER = "id, name, email, phone, role, created_at";

/**
 * POST /api/auth/register
 * Response shape preserved: { message, token, userId, role, user }
 */
const registerUser = asyncHandler(async (req, res) => {
  const { name, email, phone, password } = req.body;
  const role = String(req.body.role || "customer").toLowerCase();

  if (!name || !email || !phone || !password) {
    throw badRequest("All fields (name, email, phone, password) are required");
  }
  if (!isEmail(email)) throw badRequest("Please enter a valid email address");
  if (!isPhone(phone)) throw badRequest("Please enter a valid phone number");
  if (String(password).length < 8) {
    throw badRequest("Password must be at least 8 characters");
  }
  if (!["customer", "owner"].includes(role)) {
    throw badRequest("Role must be either customer or owner");
  }

  const cleanEmail = String(email).trim().toLowerCase();
  const hashedPassword = await bcrypt.hash(String(password), 12);

  try {
    const result = await pool.query(
      `INSERT INTO users (name, email, phone, password, role)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING ${PUBLIC_USER}`,
      [String(name).trim(), cleanEmail, String(phone).trim(), hashedPassword, role]
    );

    const user = result.rows[0];
    const token = signToken(user);

    return res.status(201).json({
      message: "User registered successfully",
      token,
      userId: user.id,
      role: user.role,
      user,
    });
  } catch (err) {
    if (err.code === "23505") {
      throw badRequest("An account with this email already exists");
    }
    throw err;
  }
});

/**
 * POST /api/auth/login
 * Response shape preserved: { message, token, userId, role, user }
 */
const loginUser = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) throw badRequest("Email and password are required");

  const result = await pool.query(
    `SELECT id, name, email, phone, role, password, created_at
     FROM users WHERE email = $1`,
    [String(email).trim().toLowerCase()]
  );

  if (result.rows.length === 0) throw unauthorized("Invalid email or password");

  const user = result.rows[0];
  const isMatch = await bcrypt.compare(String(password), user.password);
  if (!isMatch) throw unauthorized("Invalid email or password");

  const token = signToken(user);
  delete user.password;

  return res.json({
    message: "Login successful",
    token,
    userId: user.id,
    role: user.role,
    user,
  });
});

/** GET /api/auth/me */
const getMe = asyncHandler(async (req, res) => {
  res.json({ user: req.user });
});

/** PUT /api/auth/profile */
const updateProfile = asyncHandler(async (req, res) => {
  const { name, phone, email } = req.body;
  const fields = [];
  const values = [];

  if (name !== undefined) {
    if (!String(name).trim()) throw badRequest("Name cannot be empty");
    values.push(String(name).trim());
    fields.push(`name = $${values.length}`);
  }
  if (phone !== undefined) {
    if (!isPhone(phone)) throw badRequest("Please enter a valid phone number");
    values.push(String(phone).trim());
    fields.push(`phone = $${values.length}`);
  }
  if (email !== undefined) {
    if (!isEmail(email)) throw badRequest("Please enter a valid email address");
    values.push(String(email).trim().toLowerCase());
    fields.push(`email = $${values.length}`);
  }

  if (fields.length === 0) throw badRequest("Nothing to update");

  values.push(req.user.id);
  try {
    const result = await pool.query(
      `UPDATE users SET ${fields.join(", ")}, updated_at = NOW()
       WHERE id = $${values.length}
       RETURNING ${PUBLIC_USER}`,
      values
    );
    res.json({ message: "Profile updated", user: result.rows[0] });
  } catch (err) {
    if (err.code === "23505") throw badRequest("That email is already in use");
    throw err;
  }
});

/** PUT /api/auth/password */
const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword) {
    throw badRequest("Current and new password are required");
  }
  if (String(newPassword).length < 8) {
    throw badRequest("New password must be at least 8 characters");
  }

  const result = await pool.query("SELECT password FROM users WHERE id = $1", [
    req.user.id,
  ]);
  const match = await bcrypt.compare(String(currentPassword), result.rows[0].password);
  if (!match) throw badRequest("Current password is incorrect");

  const hashed = await bcrypt.hash(String(newPassword), 12);
  await pool.query(
    "UPDATE users SET password = $1, updated_at = NOW() WHERE id = $2",
    [hashed, req.user.id]
  );

  await createNotification(req.app.get("io"), {
    userId: req.user.id,
    type: "account",
    message: "Your password was changed successfully.",
    link: req.user.role === "owner" ? "/owner/profile" : "/dashboard/profile",
  });

  res.json({ message: "Password updated successfully" });
});

module.exports = {
  registerUser,
  loginUser,
  getMe,
  updateProfile,
  changePassword,
};
