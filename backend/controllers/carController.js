const pool = require("../config/db");
const {
  asyncHandler,
  badRequest,
  forbidden,
  notFound,
  toNumber,
  toInt,
  pagination,
  round2,
} = require("../utils/helpers");

const CAR_COLUMNS = `
  c.id, c.owner_id, c.car_name, c.brand, c.category, c.location,
  c.price_per_km, c.car_image, c.description, c.fuel_type, c.transmission,
  c.seats, c.is_active, c.images, c.created_at, c.updated_at
`;

const RATING_JOIN = `
  LEFT JOIN (
    SELECT b.car_id,
           ROUND(AVG(r.rating)::numeric, 2) AS avg_rating,
           COUNT(r.id) AS total_ratings
    FROM ratings r
    JOIN bookings b ON b.id = r.booking_id
    GROUP BY b.car_id
  ) rt ON rt.car_id = c.id
`;

const SORTS = {
  newest: "c.created_at DESC",
  price_asc: "c.price_per_km ASC",
  price_desc: "c.price_per_km DESC",
  rating: "COALESCE(rt.avg_rating, 0) DESC, c.created_at DESC",
  name: "c.car_name ASC",
};

/** Shared optional-field validation for create + update. */
function validateCarFields(body, { partial }) {
  const out = {};

  const text = (key, max) => {
    if (body[key] === undefined) return undefined;
    const value = String(body[key]).trim();
    if (value.length > max) throw badRequest(`${key.replace(/_/g, " ")} is too long`);
    return value || null;
  };

  if (!partial || body.car_name !== undefined) {
    const name = String(body.car_name || "").trim();
    if (!name) throw badRequest("Car name is required");
    if (name.length > 100) throw badRequest("Car name is too long");
    out.car_name = name;
  }

  if (!partial || body.location !== undefined) {
    const location = String(body.location || "").trim();
    if (!location) throw badRequest("Location is required");
    if (location.length > 100) throw badRequest("Location is too long");
    out.location = location;
  }

  if (!partial || body.price_per_km !== undefined) {
    const price = toNumber(body.price_per_km);
    if (!Number.isFinite(price) || price <= 0) {
      throw badRequest("Price per km must be a positive number");
    }
    if (price > 100000) throw badRequest("Price per km is unrealistically high");
    out.price_per_km = round2(price);
  }

  out.brand = text("brand", 80);
  out.category = text("category", 50);
  out.description = text("description", 3000);
  out.fuel_type = text("fuel_type", 30);
  out.transmission = text("transmission", 30);

  if (body.seats !== undefined) {
    if (body.seats === "" || body.seats === null) {
      out.seats = null;
    } else {
      const seats = toInt(body.seats, NaN);
      if (!Number.isFinite(seats) || seats < 1 || seats > 60) {
        throw badRequest("Seats must be a number between 1 and 60");
      }
      out.seats = seats;
    }
  } else if (!partial) {
    out.seats = null;
  }

  return out;
}

function carPayload(fields, extra = {}) {
  const entries = Object.entries({ ...fields, ...extra }).filter(
    ([, value]) => value !== undefined
  );
  const columns = entries.map(([key]) => key);
  const values = entries.map(([, value]) => value);
  const placeholders = values.map((_, i) => `$${i + 1}`);
  return { columns, values, placeholders };
}

/** POST /api/cars/add (owner) - response is the created car, as before. */
const addCar = asyncHandler(async (req, res) => {
  const fields = validateCarFields(req.body, { partial: false });

  if (!req.file) throw badRequest("Car image is required");

  const images = [req.file.path];
  const { columns, values, placeholders } = carPayload(fields, {
    owner_id: req.user.id,
    car_image: req.file.path,
    images: JSON.stringify(images),
  });

  const result = await pool.query(
    `INSERT INTO cars (${columns.join(", ")})
     VALUES (${placeholders.join(", ")})
     RETURNING *`,
    values
  );

  res.status(201).json(result.rows[0]);
});

/**
 * GET /api/cars
 * Preserves the array response body. Filtering, sorting and pagination are
 * exposed through query params and response headers (X-Total-Count etc).
 */
const getAllCars = asyncHandler(async (req, res) => {
  const { page, limit, offset } = pagination(req.query, 12);
  const where = ["c.is_active = TRUE"];
  const values = [];

  const add = (clause, value) => {
    values.push(value);
    where.push(clause.replace("?", `$${values.length}`));
  };

  if (req.query.q) {
    values.push(`%${String(req.query.q).trim()}%`);
    const p = `$${values.length}`;
    where.push(`(c.car_name ILIKE ${p} OR c.brand ILIKE ${p} OR c.location ILIKE ${p})`);
  }
  if (req.query.location) add("c.location ILIKE ?", `%${req.query.location}%`);
  if (req.query.category) add("c.category = ?", req.query.category);
  if (req.query.fuel_type) add("c.fuel_type = ?", req.query.fuel_type);
  if (req.query.transmission) add("c.transmission = ?", req.query.transmission);
  if (req.query.seats) add("c.seats >= ?", toInt(req.query.seats, 1));
  if (req.query.owner_id) add("c.owner_id = ?", toInt(req.query.owner_id, 0));

  const minPrice = toNumber(req.query.minPrice);
  if (Number.isFinite(minPrice)) add("c.price_per_km >= ?", minPrice);

  const maxPrice = toNumber(req.query.maxPrice);
  if (Number.isFinite(maxPrice)) add("c.price_per_km <= ?", maxPrice);

  const whereSql = `WHERE ${where.join(" AND ")}`;
  const sortKey = String(req.query.sort || "");
  const orderBy = Object.prototype.hasOwnProperty.call(SORTS, sortKey)
    ? SORTS[sortKey]
    : SORTS.newest;

  const countResult = await pool.query(
    `SELECT COUNT(*)::int AS total FROM cars c ${whereSql}`,
    values
  );

  const listValues = [...values, limit, offset];
  const result = await pool.query(
    `SELECT ${CAR_COLUMNS},
            u.name AS owner_name,
            COALESCE(rt.avg_rating, 0) AS avg_rating,
            COALESCE(rt.total_ratings, 0) AS total_ratings
     FROM cars c
     JOIN users u ON u.id = c.owner_id
     ${RATING_JOIN}
     ${whereSql}
     ORDER BY ${orderBy}
     LIMIT $${listValues.length - 1} OFFSET $${listValues.length}`,
    listValues
  );

  const total = countResult.rows[0].total;
  res.set("X-Total-Count", String(total));
  res.set("X-Page", String(page));
  res.set("X-Limit", String(limit));
  res.set("Access-Control-Expose-Headers", "X-Total-Count, X-Page, X-Limit");
  res.json(result.rows);
});

/** GET /api/cars/meta - filter options derived from real data. */
const getCarMeta = asyncHandler(async (_req, res) => {
  const result = await pool.query(`
    SELECT
      ARRAY(SELECT DISTINCT category FROM cars WHERE category IS NOT NULL ORDER BY category) AS categories,
      ARRAY(SELECT DISTINCT fuel_type FROM cars WHERE fuel_type IS NOT NULL ORDER BY fuel_type) AS fuel_types,
      ARRAY(SELECT DISTINCT transmission FROM cars WHERE transmission IS NOT NULL ORDER BY transmission) AS transmissions,
      ARRAY(SELECT DISTINCT location FROM cars WHERE location IS NOT NULL ORDER BY location) AS locations,
      COALESCE(MIN(price_per_km), 0) AS min_price,
      COALESCE(MAX(price_per_km), 100) AS max_price
    FROM cars
    WHERE is_active = TRUE
  `);
  res.json(result.rows[0]);
});

/** GET /api/cars/owner/mine (owner) */
const getOwnerCars = asyncHandler(async (req, res) => {
  const result = await pool.query(
    `SELECT ${CAR_COLUMNS},
            COALESCE(rt.avg_rating, 0) AS avg_rating,
            COALESCE(rt.total_ratings, 0) AS total_ratings,
            COALESCE(bk.total_bookings, 0) AS total_bookings,
            COALESCE(bk.active_bookings, 0) AS active_bookings
     FROM cars c
     ${RATING_JOIN}
     LEFT JOIN (
       SELECT car_id,
              COUNT(*)::int AS total_bookings,
              COUNT(*) FILTER (WHERE status IN ('pending', 'approved'))::int AS active_bookings
       FROM bookings
       GROUP BY car_id
     ) bk ON bk.car_id = c.id
     WHERE c.owner_id = $1
     ORDER BY c.created_at DESC`,
    [req.user.id]
  );
  res.json(result.rows);
});

/** GET /api/cars/:id (public) */
const getCarById = asyncHandler(async (req, res) => {
  const id = toInt(req.params.id, 0);
  if (!id) throw badRequest("Invalid car id");

  const result = await pool.query(
    `SELECT ${CAR_COLUMNS},
            u.name AS owner_name,
            u.created_at AS owner_since,
            COALESCE(rt.avg_rating, 0) AS avg_rating,
            COALESCE(rt.total_ratings, 0) AS total_ratings
     FROM cars c
     JOIN users u ON u.id = c.owner_id
     ${RATING_JOIN}
     WHERE c.id = $1`,
    [id]
  );

  if (result.rows.length === 0) throw notFound("Car not found");

  const [reviews, ranges] = await Promise.all([
    pool.query(
      `SELECT r.id, r.rating, r.review, r.created_at, u.name AS reviewer_name
       FROM ratings r
       JOIN bookings b ON b.id = r.booking_id
       JOIN users u ON u.id = r.user_id
       WHERE b.car_id = $1
       ORDER BY r.created_at DESC
       LIMIT 12`,
      [id]
    ),
    pool.query(
      `SELECT start_date, end_date, start_time, end_time, status
       FROM bookings
       WHERE car_id = $1
         AND status IN ('pending', 'approved')
         AND end_date >= CURRENT_DATE
       ORDER BY start_date ASC`,
      [id]
    ),
  ]);

  const car = result.rows[0];
  car.reviews = reviews.rows;
  car.booked_ranges = ranges.rows;
  res.json(car);
});

/** PUT /api/cars/:id (owner) */
const updateCar = asyncHandler(async (req, res) => {
  const id = toInt(req.params.id, 0);
  const owned = await pool.query("SELECT owner_id FROM cars WHERE id = $1", [id]);
  if (owned.rows.length === 0) throw notFound("Car not found");
  if (owned.rows[0].owner_id !== req.user.id) throw forbidden("This car is not yours");

  const fields = validateCarFields(req.body, { partial: true });
  const entries = Object.entries(fields).filter(([, v]) => v !== undefined);

  if (entries.length === 0) throw badRequest("Nothing to update");

  const values = entries.map(([, v]) => v);
  const sets = entries.map(([k], i) => `${k} = $${i + 1}`);
  values.push(id);

  const result = await pool.query(
    `UPDATE cars SET ${sets.join(", ")}, updated_at = NOW()
     WHERE id = $${values.length}
     RETURNING *`,
    values
  );

  res.json(result.rows[0]);
});

/** PATCH /api/cars/:id/status (owner) */
const setCarActive = asyncHandler(async (req, res) => {
  const id = toInt(req.params.id, 0);
  const isActive = Boolean(req.body.is_active);

  const owned = await pool.query("SELECT owner_id FROM cars WHERE id = $1", [id]);
  if (owned.rows.length === 0) throw notFound("Car not found");
  if (owned.rows[0].owner_id !== req.user.id) throw forbidden("This car is not yours");

  const result = await pool.query(
    `UPDATE cars SET is_active = $1, updated_at = NOW() WHERE id = $2 RETURNING *`,
    [isActive, id]
  );

  res.json({ message: isActive ? "Listing activated" : "Listing deactivated", car: result.rows[0] });
});

/**
 * DELETE /api/cars/:id (owner)
 * Cars with booking history are deactivated instead of deleted so that
 * customers keep their booking and review records.
 */
const deleteCar = asyncHandler(async (req, res) => {
  const id = toInt(req.params.id, 0);
  const owned = await pool.query("SELECT owner_id FROM cars WHERE id = $1", [id]);
  if (owned.rows.length === 0) throw notFound("Car not found");
  if (owned.rows[0].owner_id !== req.user.id) throw forbidden("This car is not yours");

  const bookings = await pool.query(
    "SELECT COUNT(*)::int AS total FROM bookings WHERE car_id = $1",
    [id]
  );

  if (bookings.rows[0].total > 0) {
    await pool.query(
      "UPDATE cars SET is_active = FALSE, updated_at = NOW() WHERE id = $1",
      [id]
    );
    return res.json({
      message: "This car has booking history, so the listing was deactivated instead of deleted.",
      softDeleted: true,
    });
  }

  await pool.query("DELETE FROM cars WHERE id = $1", [id]);
  res.json({ message: "Car deleted", softDeleted: false });
});

/** POST /api/cars/:id/images (owner) - appends to the gallery. */
const addCarImages = asyncHandler(async (req, res) => {
  const id = toInt(req.params.id, 0);
  const owned = await pool.query(
    "SELECT owner_id, car_image, images FROM cars WHERE id = $1",
    [id]
  );
  if (owned.rows.length === 0) throw notFound("Car not found");
  if (owned.rows[0].owner_id !== req.user.id) throw forbidden("This car is not yours");

  const files = req.files || (req.file ? [req.file] : []);
  if (files.length === 0) throw badRequest("No images uploaded");

  const car = owned.rows[0];
  const current = Array.isArray(car.images) ? car.images : [];
  const uploaded = files.map((f) => f.path);
  const images = [...current, ...uploaded];

  const result = await pool.query(
    `UPDATE cars SET images = $1::jsonb, car_image = COALESCE(car_image, $2), updated_at = NOW()
     WHERE id = $3 RETURNING *`,
    [JSON.stringify(images), uploaded[0], id]
  );

  res.json(result.rows[0]);
});

/** DELETE /api/cars/:id/images (owner) - body: { url } */
const removeCarImage = asyncHandler(async (req, res) => {
  const id = toInt(req.params.id, 0);
  const url = String(req.body.url || "");
  if (!url) throw badRequest("Image url is required");

  const owned = await pool.query(
    "SELECT owner_id, car_image, images FROM cars WHERE id = $1",
    [id]
  );
  if (owned.rows.length === 0) throw notFound("Car not found");
  if (owned.rows[0].owner_id !== req.user.id) throw forbidden("This car is not yours");

  const car = owned.rows[0];
  const images = (Array.isArray(car.images) ? car.images : []).filter((i) => i !== url);
  const carImage = car.car_image === url ? images[0] || null : car.car_image;

  const result = await pool.query(
    `UPDATE cars SET images = $1::jsonb, car_image = $2, updated_at = NOW()
     WHERE id = $3 RETURNING *`,
    [JSON.stringify(images), carImage, id]
  );

  res.json(result.rows[0]);
});

module.exports = {
  addCar,
  getAllCars,
  getCarMeta,
  getCarById,
  getOwnerCars,
  updateCar,
  setCarActive,
  deleteCar,
  addCarImages,
  removeCarImage,
};
