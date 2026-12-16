const pool = require("../config/db");
const {
  asyncHandler,
  badRequest,
  forbidden,
  notFound,
  toInt,
} = require("../utils/helpers");

/**
 * POST /api/ratings/add
 * A review is only allowed for the customer of a completed rental, once.
 */
const addRating = asyncHandler(async (req, res) => {
  const bookingId = toInt(req.body.booking_id, 0);
  const rating = toInt(req.body.rating, 0);
  const review = String(req.body.review || "").trim();

  if (!bookingId) throw badRequest("booking_id is required");
  if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
    throw badRequest("Rating must be between 1 and 5");
  }
  if (review.length > 2000) throw badRequest("Review is too long (max 2000 characters)");

  const booking = await pool.query(
    `SELECT b.id, b.user_id, b.status, c.car_name
     FROM bookings b JOIN cars c ON c.id = b.car_id
     WHERE b.id = $1`,
    [bookingId]
  );

  if (booking.rows.length === 0) throw notFound("Booking not found");

  const row = booking.rows[0];
  if (row.user_id !== req.user.id) {
    throw forbidden("You can only review your own rentals");
  }
  if (row.status !== "completed") {
    throw badRequest("You can review a car once the rental is completed");
  }

  const existing = await pool.query(
    "SELECT id FROM ratings WHERE booking_id = $1",
    [bookingId]
  );
  if (existing.rows.length > 0) {
    throw badRequest("You have already reviewed this rental");
  }

  const result = await pool.query(
    `INSERT INTO ratings (booking_id, user_id, rating, review, created_at)
     VALUES ($1, $2, $3, $4, NOW())
     RETURNING *`,
    [bookingId, req.user.id, rating, review]
  );

  res.status(201).json({
    message: "Rating added successfully",
    data: result.rows[0],
  });
});

/** GET /api/ratings/car/:car_id - public. */
const getCarRatings = asyncHandler(async (req, res) => {
  const carId = toInt(req.params.car_id, 0);
  if (!carId) throw badRequest("Invalid car id");

  const ratings = await pool.query(
    `SELECT r.id, r.rating, r.review, r.created_at,
            u.name AS reviewer_name, b.car_id
     FROM ratings r
     JOIN users u    ON r.user_id = u.id
     JOIN bookings b ON r.booking_id = b.id
     WHERE b.car_id = $1
     ORDER BY r.created_at DESC`,
    [carId]
  );

  const stats = await pool.query(
    `SELECT AVG(r.rating) AS average_rating, COUNT(*)::int AS total_ratings
     FROM ratings r JOIN bookings b ON r.booking_id = b.id
     WHERE b.car_id = $1`,
    [carId]
  );

  res.json({
    ratings: ratings.rows,
    // pg returns numeric as a string - normalise so the frontend can format it.
    averageRating: Number(stats.rows[0].average_rating) || 0,
    totalRatings: stats.rows[0].total_ratings || 0,
  });
});

/** GET /api/ratings/:booking_id - only the two participants may read it. */
const getBookingRating = asyncHandler(async (req, res) => {
  const bookingId = toInt(req.params.booking_id, 0);

  const booking = await pool.query(
    `SELECT b.user_id, c.owner_id
     FROM bookings b JOIN cars c ON c.id = b.car_id
     WHERE b.id = $1`,
    [bookingId]
  );

  if (booking.rows.length === 0) throw notFound("Booking not found");

  const { user_id, owner_id } = booking.rows[0];
  if (req.user.id !== user_id && req.user.id !== owner_id) {
    throw forbidden("You do not have access to this review");
  }

  const rating = await pool.query(
    "SELECT * FROM ratings WHERE booking_id = $1",
    [bookingId]
  );

  res.json(rating.rows[0] || null);
});

module.exports = { addRating, getCarRatings, getBookingRating };
