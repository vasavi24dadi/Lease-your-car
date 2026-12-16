const pool = require("../config/db");

/** Emit to a single user's room if the socket server is available. */
function emitToUser(io, userId, event, payload) {
  if (!io || !userId) return;
  try {
    io.to(`user-${userId}`).emit(event, payload);
  } catch (err) {
    console.error(`[socket] emit ${event} failed:`, err.message);
  }
}

/**
 * Persists a notification and pushes it in real time.
 *
 * The legacy `owner_id` column is kept populated with the recipient id so the
 * original owner-notification queries continue to work unchanged.
 */
async function createNotification(io, { userId, bookingId = null, type = "general", message, link = null }) {
  if (!userId) return null;

  let row = null;
  try {
    const result = await pool.query(
      `INSERT INTO notifications (user_id, owner_id, booking_id, type, message, link, is_read)
       VALUES ($1, $2, $3, $4, $5, $6, FALSE)
       RETURNING *`,
      [userId, userId, bookingId, type, message, link]
    );
    row = result.rows[0];
  } catch (err) {
    // A notification failure must never break the primary action.
    console.error("[notify] failed to persist notification:", err.message);
    return null;
  }

  emitToUser(io, userId, "notification", row);
  return row;
}

module.exports = { createNotification, emitToUser };
