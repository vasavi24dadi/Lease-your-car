const express = require("express");
const router = express.Router();

const {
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
} = require("../controllers/carController");
const authMiddleware = require("../middleware/authMiddleware");
const { requireRole } = authMiddleware;
const { uploadSingle, uploadMany } = require("../middleware/upload");

// Public browse
router.get("/", getAllCars);
router.get("/meta", getCarMeta);

// Owner (declared before "/:id" so they are not swallowed)
router.get("/owner/mine", authMiddleware, requireRole("owner"), getOwnerCars);
router.post("/add", authMiddleware, requireRole("owner"), uploadSingle, addCar);

router.post(
  "/:id/images",
  authMiddleware,
  requireRole("owner"),
  uploadMany,
  addCarImages
);
router.delete("/:id/images", authMiddleware, requireRole("owner"), removeCarImage);

// Public detail (after the static owner routes)
router.get("/:id", getCarById);

// Owner mutations
router.put("/:id", authMiddleware, requireRole("owner"), updateCar);
router.patch("/:id/status", authMiddleware, requireRole("owner"), setCarActive);
router.delete("/:id", authMiddleware, requireRole("owner"), deleteCar);

module.exports = router;
