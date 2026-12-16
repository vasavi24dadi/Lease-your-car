const express = require("express");
const router = express.Router();

const {
  sendMessage,
  getMessages,
  getConversations,
  markConversationRead,
  getUnreadCount,
} = require("../controllers/chatController");
const authMiddleware = require("../middleware/authMiddleware");

router.post("/send", authMiddleware, sendMessage);

// Static routes must come before "/:booking_id"
router.get("/unread-count", authMiddleware, getUnreadCount);
router.get("/user/conversations", authMiddleware, getConversations);

router.get("/:booking_id", authMiddleware, getMessages);
router.put("/:booking_id/read", authMiddleware, markConversationRead);

module.exports = router;
