const pool = require("../config/db");
const { createNotification, emitToUser } = require("../services/notify");
const {
  asyncHandler,
  badRequest,
  forbidden,
  notFound,
  toInt,
} = require("../utils/helpers");

/** Loads a booking together with both participants. */
async function loadParticipants(bookingId) {
  const result = await pool.query(
    `SELECT b.id, b.user_id AS customer_id, c.owner_id, c.car_name
     FROM bookings b JOIN cars c ON c.id = b.car_id
     WHERE b.id = $1`,
    [bookingId]
  );
  return result.rows[0] || null;
}

function resolveRoles(userId, booking) {
  const isCustomer = booking.customer_id === userId;
  const isOwner = booking.owner_id === userId;
  if (!isCustomer && !isOwner) throw forbidden("You are not part of this conversation");
  return {
    isCustomer,
    isOwner,
    counterpartId: isCustomer ? booking.owner_id : booking.customer_id,
  };
}

/** POST /api/chat/send */
const sendMessage = asyncHandler(async (req, res) => {
  const bookingId = toInt(req.body.booking_id, 0);
  const message = String(req.body.message || "").trim();

  if (!bookingId) throw badRequest("booking_id is required");
  if (!message) throw badRequest("Message cannot be empty");
  if (message.length > 2000) throw badRequest("Message is too long (max 2000 characters)");

  const booking = await loadParticipants(bookingId);
  if (!booking) throw notFound("Booking not found");

  const { counterpartId } = resolveRoles(req.user.id, booking);

  // receiver_id is accepted for backward compatibility but must be the
  // counterpart, never an arbitrary third party.
  if (req.body.receiver_id && toInt(req.body.receiver_id, 0) !== counterpartId) {
    throw forbidden("Invalid message recipient");
  }

  const result = await pool.query(
    `INSERT INTO messages (booking_id, sender_id, receiver_id, message_text, is_read, created_at)
     VALUES ($1, $2, $3, $4, FALSE, NOW())
     RETURNING *`,
    [bookingId, req.user.id, counterpartId, message]
  );

  const row = result.rows[0];
  const io = req.app.get("io");

  emitToUser(io, counterpartId, "new-message", {
    ...row,
    sender_name: req.user.name,
    car_name: booking.car_name,
  });

  await createNotification(io, {
    userId: counterpartId,
    bookingId,
    type: "message",
    message: `New message from ${req.user.name} about ${booking.car_name}`,
    link: req.user.role === "owner" ? "/dashboard/messages" : "/owner/messages",
  });

  res.json({ message: "Message sent successfully", data: row });
});

/** GET /api/chat/:booking_id - returns the message array (unchanged shape). */
const getMessages = asyncHandler(async (req, res) => {
  const bookingId = toInt(req.params.booking_id, 0);
  const booking = await loadParticipants(bookingId);
  if (!booking) throw notFound("Booking not found");

  resolveRoles(req.user.id, booking);

  const messages = await pool.query(
    `SELECT m.*, u1.name AS sender_name, u2.name AS receiver_name
     FROM messages m
     JOIN users u1 ON m.sender_id = u1.id
     JOIN users u2 ON m.receiver_id = u2.id
     WHERE m.booking_id = $1
     ORDER BY m.created_at ASC`,
    [bookingId]
  );

  res.json(messages.rows);
});

/** PUT /api/chat/:booking_id/read */
const markConversationRead = asyncHandler(async (req, res) => {
  const bookingId = toInt(req.params.booking_id, 0);
  const booking = await loadParticipants(bookingId);
  if (!booking) throw notFound("Booking not found");

  resolveRoles(req.user.id, booking);

  const result = await pool.query(
    `UPDATE messages SET is_read = TRUE
     WHERE booking_id = $1 AND receiver_id = $2 AND is_read = FALSE
     RETURNING id`,
    [bookingId, req.user.id]
  );

  res.json({ message: "Conversation marked as read", updated: result.rowCount });
});

/** GET /api/chat/user/conversations */
const getConversations = asyncHandler(async (req, res) => {
  const userId = req.user.id;

  const result = await pool.query(
    `SELECT DISTINCT ON (m.booking_id)
            m.booking_id,
            other_id AS other_user_id,
            u.name   AS other_user_name,
            m.message_text AS last_message,
            m.created_at,
            c.car_name,
            c.car_image,
            COALESCE(unread.count, 0) AS unread_count
     FROM messages m
     JOIN users u ON u.id = CASE WHEN m.sender_id = $1 THEN m.receiver_id ELSE m.sender_id END
     JOIN bookings b ON b.id = m.booking_id
     JOIN cars c ON c.id = b.car_id
     CROSS JOIN LATERAL (
       SELECT CASE WHEN m.sender_id = $1 THEN m.receiver_id ELSE m.sender_id END AS other_id
     ) o
     LEFT JOIN LATERAL (
       SELECT COUNT(*)::int AS count
       FROM messages x
       WHERE x.booking_id = m.booking_id AND x.receiver_id = $1 AND x.is_read = FALSE
     ) unread ON TRUE
     WHERE m.sender_id = $1 OR m.receiver_id = $1
     ORDER BY m.booking_id, m.created_at DESC`,
    [userId]
  );

  res.json(result.rows);
});

/** GET /api/chat/unread-count */
const getUnreadCount = asyncHandler(async (req, res) => {
  const result = await pool.query(
    `SELECT COUNT(*)::int AS count FROM messages
     WHERE receiver_id = $1 AND is_read = FALSE`,
    [req.user.id]
  );
  res.json({ count: result.rows[0].count });
});

module.exports = {
  sendMessage,
  getMessages,
  getConversations,
  markConversationRead,
  getUnreadCount,
};
