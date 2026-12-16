const express = require("express");
const router = express.Router();

const {
  bookCar,
  getMyBookings,
  getBookingsForMyCars,
  updateBookingStatus,
  approveBooking,
  rejectBooking,
  cancelBooking,
  getOwnerStats,
  getOwnerEarnings,
  getNotifications,
  markNotificationRead,
} = require("../controllers/bookingController");

const authMiddleware = require("../middleware/authMiddleware");
const { requireRole } = authMiddleware;

// Customer
router.post("/", authMiddleware, bookCar);
router.get("/", authMiddleware, getMyBookings);

// Owner
router.get("/owner", authMiddleware, requireRole("owner"), getBookingsForMyCars);
router.get("/owner/stats", authMiddleware, requireRole("owner"), getOwnerStats);
router.get("/owner/earnings", authMiddleware, requireRole("owner"), getOwnerEarnings);

// Status changes
router.put("/:bookingId/status", authMiddleware, updateBookingStatus);
router.put("/:booking_id/approve", authMiddleware, requireRole("owner"), approveBooking);
router.put("/:booking_id/reject", authMiddleware, requireRole("owner"), rejectBooking);
router.put("/:id/cancel", authMiddleware, cancelBooking);

// Legacy notification endpoints (kept for backward compatibility)
router.get("/notifications/list", authMiddleware, getNotifications);
router.put("/notifications/:notification_id/read", authMiddleware, markNotificationRead);

module.exports = router;
