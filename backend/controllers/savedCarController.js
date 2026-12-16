const pool = require("../config/db");
const { asyncHandler, badRequest, notFound, toInt } = require("../utils/helpers");

/** GET /api/saved-cars */
const listSavedCars = asyncHandler(async (req, res) => {
  const result = await pool.query(
    `SELECT c.id, c.car_name, c.brand, c.category, c.location, c.price_per_km,
            c.car_image, c.images, c.seats, c.fuel_type, c.transmission,
            c.is_active, s.created_at AS saved_at,
            COALESCE(rt.avg_rating, 0) AS avg_rating,
            COALESCE(rt.total_ratings, 0) AS total_ratings
     FROM saved_cars s
     JOIN cars c ON c.id = s.car_id
     LEFT JOIN (
       SELECT b.car_id, ROUND(AVG(r.rating)::numeric, 2) AS avg_rating, COUNT(r.id) AS total_ratings
       FROM ratings r JOIN bookings b ON b.id = r.booking_id
       GROUP BY b.car_id
     ) rt ON rt.car_id = c.id
     WHERE s.user_id = $1
     ORDER BY s.created_at DESC`,
    [req.user.id]
  );
  res.json(result.rows);
});

/** GET /api/saved-cars/ids - lightweight list for heart icons. */
const listSavedIds = asyncHandler(async (req, res) => {
  const result = await pool.query(
    "SELECT car_id FROM saved_cars WHERE user_id = $1",
    [req.user.id]
  );
  res.json(result.rows.map((r) => r.car_id));
});

/** POST /api/saved-cars/:carId */
const saveCar = asyncHandler(async (req, res) => {
  const carId = toInt(req.params.carId, 0);
  const car = await pool.query("SELECT id FROM cars WHERE id = $1", [carId]);
  if (car.rows.length === 0) throw notFound("Car not found");

  await pool.query(
    `INSERT INTO saved_cars (user_id, car_id) VALUES ($1, $2)
     ON CONFLICT (user_id, car_id) DO NOTHING`,
    [req.user.id, carId]
  );

  res.status(201).json({ message: "Saved to your wishlist", carId });
});

/** DELETE /api/saved-cars/:carId */
const unsaveCar = asyncHandler(async (req, res) => {
  const carId = toInt(req.params.carId, 0);
  if (!carId) throw badRequest("Invalid car id");

  await pool.query("DELETE FROM saved_cars WHERE user_id = $1 AND car_id = $2", [
    req.user.id,
    carId,
  ]);

  res.json({ message: "Removed from your wishlist", carId });
});

module.exports = { listSavedCars, listSavedIds, saveCar, unsaveCar };
