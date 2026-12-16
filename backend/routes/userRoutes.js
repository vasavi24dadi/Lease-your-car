const express = require("express");
const router = express.Router();

const {
  registerUser,
  loginUser,
  getMe,
  updateProfile,
  changePassword,
} = require("../controllers/userController");
const protect = require("../middleware/authMiddleware");

// Public
router.post("/register", registerUser);
router.post("/login", loginUser);

// Protected
router.get("/me", protect, getMe);
router.get("/profile", protect, (req, res) =>
  res.json({ message: "Access granted", user: req.user })
);
router.put("/profile", protect, updateProfile);
router.put("/password", protect, changePassword);

module.exports = router;
