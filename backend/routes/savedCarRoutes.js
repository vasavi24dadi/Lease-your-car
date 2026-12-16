const express = require("express");
const router = express.Router();

const {
  listSavedCars,
  listSavedIds,
  saveCar,
  unsaveCar,
} = require("../controllers/savedCarController");
const authMiddleware = require("../middleware/authMiddleware");
const { requireRole } = authMiddleware;

router.use(authMiddleware, requireRole("customer"));

router.get("/", listSavedCars);
router.get("/ids", listSavedIds);
router.post("/:carId", saveCar);
router.delete("/:carId", unsaveCar);

module.exports = router;
