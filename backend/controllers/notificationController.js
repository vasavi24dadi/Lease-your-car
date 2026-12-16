const pool = require("../config/db");
const { asyncHandler, notFound, toInt } = require("../utils/helpers");

const SELECT = `
  id, type, message, link, is_read, booking_id, created_at
`;

/** GET /api/notifications?limit=50&unread=true */
const listNotifications = asyncHandler(async (req, res) => {
  const limit = Math.min(100, Math.max(1, toInt(req.query.limit, 50)));
  const unreadOnly = String(req.query.unread || "") === "true";

  const result = await pool.query(
    `SELECT ${SELECT}
     FROM notifications
     WHERE user_id = $1 ${unreadOnly ? "AND is_read = FALSE" : ""}
     ORDER BY created_at DESC
     LIMIT $2`,
    [req.user.id, limit]
  );

  res.json(result.rows);
});

/** GET /api/notifications/unread-count */
const unreadCount = asyncHandler(async (req, res) => {
  const result = await pool.query(
    "SELECT COUNT(*)::int AS count FROM notifications WHERE user_id = $1 AND is_read = FALSE",
    [req.user.id]
  );
  res.json({ count: result.rows[0].count });
});

/** PUT /api/notifications/:id/read */
const markRead = asyncHandler(async (req, res) => {
  const id = toInt(req.params.id, 0);
  const result = await pool.query(
    "UPDATE notifications SET is_read = TRUE WHERE id = $1 AND user_id = $2 RETURNING id",
    [id, req.user.id]
  );
  if (result.rows.length === 0) throw notFound("Notification not found");
  res.json({ message: "Notification marked as read" });
});

/** PUT /api/notifications/read-all */
const markAllRead = asyncHandler(async (req, res) => {
  const result = await pool.query(
    "UPDATE notifications SET is_read = TRUE WHERE user_id = $1 AND is_read = FALSE",
    [req.user.id]
  );
  res.json({ message: "All notifications marked as read", updated: result.rowCount });
});

module.exports = { listNotifications, unreadCount, markRead, markAllRead };
