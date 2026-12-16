const pool = require("../config/db");
const { createNotification, emitToUser } = require("../services/notify");
const {
  asyncHandler,
  badRequest,
  forbidden,
  notFound,
  conflict,
  toInt,
  toNumber,
  round2,
  isDate,
  isTime,
  toTimestamp,
} = require("../utils/helpers");

const ACTIVE_STATUSES = ["pending", "approved", "completed"];

/** Allowed status transitions. Prevents resurrecting finished bookings. */
const TRANSITIONS = {
  pending: ["approved", "rejected", "cancelled"],
  approved: ["completed", "cancelled"],
  rejected: [],
  completed: [],
  cancelled: [],
};

const BOOKING_COLUMNS = `
  b.id, b.car_id, b.user_id, b.status, b.distance, b.price_per_km, b.total_price,
  TO_CHAR(b.start_date, 'YYYY-MM-DD') AS start_date,
  TO_CHAR(b.start_time, 'HH24:MI')    AS start_time,
  TO_CHAR(b.end_date,   'YYYY-MM-DD') AS end_date,
  TO_CHAR(b.end_time,   'HH24:MI')    AS end_time,
  b.created_at, b.updated_at
`;

const platformFee = () => {
  const fee = Number(process.env.PLATFORM_FEE_PERCENT || 0);
  return Number.isFinite(fee) && fee >= 0 && fee < 100 ? fee : 0;
};

async function loadBooking(id) {
  const result = await pool.query(
    `SELECT ${BOOKING_COLUMNS},
            c.car_name, c.car_image, c.brand, c.location, c.owner_id,
            owner.name AS owner_name,
            customer.name AS customer_name,
            customer.phone AS customer_phone,
            customer.email AS customer_email
     FROM bookings b
     JOIN cars c        ON c.id = b.car_id
     JOIN users owner    ON owner.id = c.owner_id
     JOIN users customer ON customer.id = b.user_id
     WHERE b.id = $1`,
    [id]
  );
  return result.rows[0] || null;
}

function assertCanManage(user, booking) {
  const isOwner = booking.owner_id === user.id;
  const isCustomer = booking.user_id === user.id;
  if (!isOwner && !isCustomer) throw forbidden("This booking does not belong to you");
  return { isOwner, isCustomer };
}

/**
 * POST /api/bookings
 * Price is always derived from the database price_per_km, never trusted from
 * the client. Availability is checked inside a transaction with a row lock.
 */
const bookCar = asyncHandler(async (req, res) => {
  const { car_id, start_date, start_time, end_date, end_time } = req.body;
  const distance = toNumber(req.body.distance);

  if (!car_id || !start_date || !start_time || !end_date || !end_time || !req.body.distance) {
    throw badRequest(
      "All fields (car_id, start_date, start_time, end_date, end_time, distance) are required"
    );
  }
  if (!isDate(start_date) || !isDate(end_date)) throw badRequest("Invalid booking dates");
  if (!isTime(start_time) || !isTime(end_time)) throw badRequest("Invalid booking times");
  if (!Number.isFinite(distance) || distance <= 0) {
    throw badRequest("Distance must be a positive number");
  }
  if (distance > 5000) throw badRequest("Distance looks unrealistic (max 5000 km)");

  const startTs = toTimestamp(start_date, start_time);
  const endTs = toTimestamp(end_date, end_time);
  if (endTs.getTime() <= startTs.getTime()) {
    throw badRequest("The return date and time must be after the pickup date and time");
  }

  const client = await pool.connect();
  let booking;
  let car;

  try {
    await client.query("BEGIN");

    const carResult = await client.query(
      `SELECT id, owner_id, car_name, price_per_km, is_active
       FROM cars WHERE id = $1 FOR UPDATE`,
      [toInt(car_id, 0)]
    );

    if (carResult.rows.length === 0) throw notFound("Car not found");
    car = carResult.rows[0];

    if (!car.is_active) throw badRequest("This car is not currently available");
    if (car.owner_id === req.user.id) throw badRequest("You cannot book your own car");

    const clash = await client.query(
      `SELECT 1 FROM bookings
       WHERE car_id = $1
         AND status = ANY($2::text[])
         AND ($3::date + $4::time) < (end_date + end_time)
         AND ($5::date + $6::time) > (start_date + start_time)
       LIMIT 1`,
      [car.id, ACTIVE_STATUSES, start_date, start_time, end_date, end_time]
    );

    if (clash.rows.length > 0) {
      throw conflict("This car is already booked for the selected period");
    }

    const pricePerKm = Number(car.price_per_km);
    const totalPrice = round2(distance * pricePerKm);

    const inserted = await client.query(
      `INSERT INTO bookings
        (user_id, car_id, start_date, start_time, end_date, end_time,
         distance, price_per_km, total_price, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'pending')
       RETURNING *`,
      [
        req.user.id,
        car.id,
        start_date,
        start_time,
        end_date,
        end_time,
        round2(distance),
        pricePerKm,
        totalPrice,
      ]
    );

    booking = inserted.rows[0];
    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }

  const io = req.app.get("io");

  await createNotification(io, {
    userId: car.owner_id,
    bookingId: booking.id,
    type: "booking",
    message: `${req.user.name} requested ${car.car_name} for ${start_date} → ${end_date}`,
    link: "/owner/bookings",
  });

  emitToUser(io, car.owner_id, "new-booking", {
    booking_id: booking.id,
    car_name: car.car_name,
    customer_name: req.user.name,
    start_date,
    start_time,
    end_date,
    end_time,
    distance: booking.distance,
    total_price: booking.total_price,
    message: `New booking from ${req.user.name} for ${car.car_name}`,
  });

  res.status(201).json({ message: "Booking successful", booking });
});

/** GET /api/bookings - the signed-in customer's bookings. */
const getMyBookings = asyncHandler(async (req, res) => {
  const result = await pool.query(
    `SELECT ${BOOKING_COLUMNS},
            c.car_name, c.car_image, c.brand, c.location, c.owner_id,
            owner.name AS owner_name, owner.phone AS owner_phone,
            r.rating AS my_rating, r.review AS my_review
     FROM bookings b
     JOIN cars c        ON c.id = b.car_id
     JOIN users owner    ON owner.id = c.owner_id
     LEFT JOIN ratings r ON r.booking_id = b.id
     WHERE b.user_id = $1
     ORDER BY b.created_at DESC`,
    [req.user.id]
  );
  res.json(result.rows);
});

/** GET /api/bookings/owner - bookings for the owner's cars. */
const getBookingsForMyCars = asyncHandler(async (req, res) => {
  const result = await pool.query(
    `SELECT ${BOOKING_COLUMNS},
            c.car_name, c.car_image, c.brand, c.location, c.owner_id,
            customer.name AS customer_name,
            customer.phone AS customer_phone,
            customer.email AS customer_email,
            r.rating AS customer_rating
     FROM bookings b
     JOIN cars c         ON c.id = b.car_id
     JOIN users customer  ON customer.id = b.user_id
     LEFT JOIN ratings r  ON r.booking_id = b.id
     WHERE c.owner_id = $1
     ORDER BY b.created_at DESC`,
    [req.user.id]
  );
  res.json(result.rows);
});

/**
 * Applies a status transition with ownership + transition validation, then
 * notifies and emits. Returns the updated booking.
 */
async function applyTransition(req, bookingId, nextStatus) {
  const booking = await loadBooking(bookingId);
  if (!booking) throw notFound("Booking not found");

  const { isOwner, isCustomer } = assertCanManage(req.user, booking);

  if (nextStatus === "cancelled") {
    if (!isOwner && !isCustomer) throw forbidden("Not allowed");
  } else if (!isOwner) {
    throw forbidden("Only the car owner can update this booking");
  }

  const allowed = TRANSITIONS[booking.status] || [];
  if (!allowed.includes(nextStatus)) {
    throw badRequest(`A ${booking.status} booking cannot be marked as ${nextStatus}`);
  }

  if (nextStatus === "cancelled" && isCustomer) {
    const startTs = toTimestamp(booking.start_date, booking.start_time);
    if (startTs.getTime() < Date.now()) {
      throw badRequest("A rental that has already started cannot be cancelled");
    }
  }

  const updated = await pool.query(
    `UPDATE bookings SET status = $1, updated_at = NOW()
     WHERE id = $2 RETURNING *`,
    [nextStatus, bookingId]
  );

  const io = req.app.get("io");
  const customerId = booking.user_id;
  const ownerId = booking.owner_id;
  const payload = {
    booking_id: booking.id,
    car_name: booking.car_name,
    start_date: booking.start_date,
    end_date: booking.end_date,
    total_price: booking.total_price,
    status: nextStatus,
  };

  if (nextStatus === "approved") {
    await createNotification(io, {
      userId: customerId,
      bookingId: booking.id,
      type: "booking",
      message: `Your booking for ${booking.car_name} was approved.`,
      link: "/dashboard/bookings",
    });
    emitToUser(io, customerId, "booking-approved", {
      ...payload,
      message: `Your booking for ${booking.car_name} has been approved!`,
    });
  } else if (nextStatus === "rejected") {
    await createNotification(io, {
      userId: customerId,
      bookingId: booking.id,
      type: "booking",
      message: `Your booking for ${booking.car_name} was declined.`,
      link: "/dashboard/bookings",
    });
    emitToUser(io, customerId, "booking-rejected", {
      ...payload,
      message: `Your booking for ${booking.car_name} has been declined.`,
    });
  } else if (nextStatus === "cancelled") {
    const recipient = isCustomer ? ownerId : customerId;
    await createNotification(io, {
      userId: recipient,
      bookingId: booking.id,
      type: "booking",
      message: `The booking for ${booking.car_name} (${booking.start_date} → ${booking.end_date}) was cancelled.`,
      link: isCustomer ? "/owner/bookings" : "/dashboard/bookings",
    });
    emitToUser(io, recipient, "booking-cancelled", {
      ...payload,
      message: `A booking for ${booking.car_name} was cancelled.`,
    });
  } else if (nextStatus === "completed") {
    await createNotification(io, {
      userId: customerId,
      bookingId: booking.id,
      type: "booking",
      message: `Your rental of ${booking.car_name} is complete. You can now leave a review.`,
      link: "/dashboard/bookings",
    });
    emitToUser(io, customerId, "booking-completed", payload);
  }

  return { booking: updated.rows[0], original: booking, isOwner, isCustomer };
}

/** PUT /api/bookings/:bookingId/status */
const updateBookingStatus = asyncHandler(async (req, res) => {
  const status = String(req.body.status || "").toLowerCase();
  const valid = ["pending", "approved", "rejected", "completed", "cancelled"];
  if (!valid.includes(status)) throw badRequest("Invalid status");

  const { booking } = await applyTransition(req, toInt(req.params.bookingId, 0), status);
  res.json({ message: "Booking status updated", booking });
});

/** PUT /api/bookings/:booking_id/approve */
const approveBooking = asyncHandler(async (req, res) => {
  const { original } = await applyTransition(
    req,
    toInt(req.params.booking_id, 0),
    "approved"
  );
  res.json({ message: "Booking approved", notification_sent_to: original.user_id });
});

/** PUT /api/bookings/:booking_id/reject */
const rejectBooking = asyncHandler(async (req, res) => {
  const { original } = await applyTransition(
    req,
    toInt(req.params.booking_id, 0),
    "rejected"
  );
  res.json({ message: "Booking rejected", notification_sent_to: original.user_id });
});

/** PUT /api/bookings/:id/cancel - customer or owner. */
const cancelBooking = asyncHandler(async (req, res) => {
  const { booking } = await applyTransition(req, toInt(req.params.id, 0), "cancelled");
  res.json({ message: "Booking cancelled", booking });
});

/** GET /api/bookings/owner/stats */
const getOwnerStats = asyncHandler(async (req, res) => {
  const ownerId = req.user.id;
  const fee = platformFee();

  const [cars, bookings, recent, notifications, monthly] = await Promise.all([
    pool.query(
      `SELECT COUNT(*)::int AS total,
              COUNT(*) FILTER (WHERE is_active)::int AS active
       FROM cars WHERE owner_id = $1`,
      [ownerId]
    ),
    pool.query(
      `SELECT
         COUNT(*)::int AS total,
         COUNT(*) FILTER (WHERE b.status = 'pending')::int AS pending,
         COUNT(*) FILTER (WHERE b.status = 'approved'
                            AND (b.end_date + b.end_time) >= NOW())::int AS confirmed,
         COUNT(*) FILTER (WHERE b.status = 'approved'
                            AND (b.start_date + b.start_time) <= NOW()
                            AND (b.end_date + b.end_time) >= NOW())::int AS ongoing,
         COUNT(*) FILTER (WHERE b.status = 'completed')::int AS completed,
         COUNT(*) FILTER (WHERE b.status = 'rejected')::int AS rejected,
         COUNT(*) FILTER (WHERE b.status = 'cancelled')::int AS cancelled,
         COALESCE(SUM(b.total_price) FILTER (WHERE b.status = 'completed'), 0) AS gross_earnings,
         COALESCE(SUM(b.total_price) FILTER (
           WHERE b.status = 'completed'
             AND date_trunc('month', b.end_date) = date_trunc('month', CURRENT_DATE)
         ), 0) AS month_gross
       FROM bookings b
       JOIN cars c ON c.id = b.car_id
       WHERE c.owner_id = $1`,
      [ownerId]
    ),
    pool.query(
      `SELECT ${BOOKING_COLUMNS},
              c.car_name, c.car_image,
              customer.name AS customer_name
       FROM bookings b
       JOIN cars c        ON c.id = b.car_id
       JOIN users customer ON customer.id = b.user_id
       WHERE c.owner_id = $1
       ORDER BY b.created_at DESC
       LIMIT 5`,
      [ownerId]
    ),
    pool.query(
      `SELECT id, type, message, link, is_read, created_at
       FROM notifications
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 5`,
      [ownerId]
    ),
    pool.query(
      `SELECT TO_CHAR(date_trunc('month', b.end_date), 'YYYY-MM') AS month,
              COALESCE(SUM(b.total_price), 0) AS gross,
              COUNT(*)::int AS bookings
       FROM bookings b
       JOIN cars c ON c.id = b.car_id
       WHERE c.owner_id = $1
         AND b.status = 'completed'
         AND b.end_date >= date_trunc('month', CURRENT_DATE) - INTERVAL '5 months'
       GROUP BY 1
       ORDER BY 1`,
      [ownerId]
    ),
  ]);

  const row = bookings.rows[0];
  const gross = Number(row.gross_earnings);
  const monthGross = Number(row.month_gross);

  res.json({
    cars: { total: cars.rows[0].total, active: cars.rows[0].active },
    bookings: {
      total: row.total,
      pending: row.pending,
      confirmed: row.confirmed,
      ongoing: row.ongoing,
      completed: row.completed,
      rejected: row.rejected,
      cancelled: row.cancelled,
    },
    statusSummary: [
      { status: "pending", count: row.pending },
      { status: "approved", count: row.confirmed },
      { status: "completed", count: row.completed },
      { status: "rejected", count: row.rejected },
      { status: "cancelled", count: row.cancelled },
    ],
    earnings: {
      gross: round2(gross),
      net: round2(gross * (1 - fee / 100)),
      monthGross: round2(monthGross),
      monthNet: round2(monthGross * (1 - fee / 100)),
      feePercent: fee,
    },
    earningsByMonth: monthly.rows.map((m) => ({
      month: m.month,
      gross: round2(m.gross),
      net: round2(Number(m.gross) * (1 - fee / 100)),
      bookings: m.bookings,
    })),
    recentBookings: recent.rows,
    recentNotifications: notifications.rows,
  });
});

/** GET /api/bookings/owner/earnings */
const getOwnerEarnings = asyncHandler(async (req, res) => {
  const ownerId = req.user.id;
  const fee = platformFee();

  const [summary, byMonth, list] = await Promise.all([
    pool.query(
      `SELECT
         COALESCE(SUM(b.total_price) FILTER (WHERE b.status = 'completed'), 0) AS total_gross,
         COALESCE(SUM(b.total_price) FILTER (
           WHERE b.status = 'completed'
             AND date_trunc('month', b.end_date) = date_trunc('month', CURRENT_DATE)
         ), 0) AS month_gross,
         COUNT(*) FILTER (WHERE b.status = 'completed')::int AS completed_count,
         COUNT(*) FILTER (WHERE b.status = 'approved')::int AS upcoming_count
       FROM bookings b JOIN cars c ON c.id = b.car_id
       WHERE c.owner_id = $1`,
      [ownerId]
    ),
    pool.query(
      `SELECT TO_CHAR(date_trunc('month', b.end_date), 'YYYY-MM') AS month,
              COALESCE(SUM(b.total_price), 0) AS gross,
              COUNT(*)::int AS bookings
       FROM bookings b JOIN cars c ON c.id = b.car_id
       WHERE c.owner_id = $1
         AND b.status = 'completed'
         AND b.end_date >= date_trunc('month', CURRENT_DATE) - INTERVAL '11 months'
       GROUP BY 1 ORDER BY 1`,
      [ownerId]
    ),
    pool.query(
      `SELECT ${BOOKING_COLUMNS}, c.car_name, c.car_image,
              customer.name AS customer_name
       FROM bookings b
       JOIN cars c         ON c.id = b.car_id
       JOIN users customer  ON customer.id = b.user_id
       WHERE c.owner_id = $1 AND b.status IN ('completed', 'cancelled', 'rejected')
       ORDER BY b.end_date DESC
       LIMIT 100`,
      [ownerId]
    ),
  ]);

  const s = summary.rows[0];
  res.json({
    feePercent: fee,
    totalGross: round2(s.total_gross),
    totalNet: round2(Number(s.total_gross) * (1 - fee / 100)),
    monthGross: round2(s.month_gross),
    monthNet: round2(Number(s.month_gross) * (1 - fee / 100)),
    completedCount: s.completed_count,
    upcomingCount: s.upcoming_count,
    byMonth: byMonth.rows.map((m) => ({
      month: m.month,
      gross: round2(m.gross),
      net: round2(Number(m.gross) * (1 - fee / 100)),
      bookings: m.bookings,
    })),
    bookings: list.rows,
  });
});

/** GET /api/bookings/notifications/list (legacy, kept for compatibility) */
const getNotifications = asyncHandler(async (req, res) => {
  const result = await pool.query(
    `SELECT n.*, b.car_id, c.car_name, u.name AS customer_name
     FROM notifications n
     LEFT JOIN bookings b ON n.booking_id = b.id
     LEFT JOIN cars c     ON b.car_id = c.id
     LEFT JOIN users u    ON b.user_id = u.id
     WHERE n.user_id = $1
     ORDER BY n.created_at DESC
     LIMIT 20`,
    [req.user.id]
  );
  res.json(result.rows);
});

/** PUT /api/bookings/notifications/:notification_id/read (legacy) */
const markNotificationRead = asyncHandler(async (req, res) => {
  const id = toInt(req.params.notification_id, 0);
  const result = await pool.query(
    "UPDATE notifications SET is_read = TRUE WHERE id = $1 AND user_id = $2 RETURNING id",
    [id, req.user.id]
  );
  if (result.rows.length === 0) throw notFound("Notification not found");
  res.json({ message: "Notification marked as read" });
});

module.exports = {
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
};
