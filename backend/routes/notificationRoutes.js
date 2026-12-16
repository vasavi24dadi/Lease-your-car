const express = require("express");
const router = express.Router();

const {
  listNotifications,
  unreadCount,
  markRead,
  markAllRead,
} = require("../controllers/notificationController");
const authMiddleware = require("../middleware/authMiddleware");

router.get("/", authMiddleware, listNotifications);
router.get("/unread-count", authMiddleware, unreadCount);
router.put("/read-all", authMiddleware, markAllRead);
router.put("/:id/read", authMiddleware, markRead);

module.exports = router;
