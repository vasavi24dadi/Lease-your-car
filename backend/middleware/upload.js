const multer = require("multer");
const path = require("path");
const fs = require("fs");

/**
 * Single image storage layer.
 *
 * - When Cloudinary credentials are present (existing production setup) the
 *   exact same CloudinaryStorage integration is used.
 * - When they are absent (fresh local checkout) files are written to
 *   backend/uploads, which is already served at /uploads by server.js.
 *
 * Both paths return a `req.file.path` that is either an absolute https URL or
 * a "/uploads/<file>" path, so the frontend URL helper handles both.
 */

const MAX_SIZE = Number(process.env.UPLOAD_MAX_BYTES || 5 * 1024 * 1024);
const ALLOWED = /^(image\/(jpeg|jpg|png|gif|webp|avif))$/;

const hasCloudinary =
  Boolean(process.env.CLOUDINARY_CLOUD_NAME) &&
  Boolean(process.env.CLOUDINARY_API_KEY) &&
  Boolean(process.env.CLOUDINARY_API_SECRET);

let storage;

if (hasCloudinary) {
  const cloudinary = require("cloudinary").v2;
  const { CloudinaryStorage } = require("multer-storage-cloudinary");

  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });

  storage = new CloudinaryStorage({
    cloudinary,
    params: {
      folder: process.env.CLOUDINARY_FOLDER || "lease_your_car",
      allowed_formats: ["jpg", "jpeg", "png", "gif", "webp", "avif"],
      resource_type: "image",
      public_id: (req, file) => {
        const name = path
          .parse(file.originalname)
          .name.replace(/[^a-zA-Z0-9]/g, "_")
          .slice(0, 40);
        return `car-${name}-${Date.now()}-${Math.round(Math.random() * 1e6)}`;
      },
    },
  });
} else {
  const uploadDir = path.join(__dirname, "..", "uploads");
  fs.mkdirSync(uploadDir, { recursive: true });

  storage = multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadDir),
    filename: (_req, file, cb) => {
      const name = path
        .parse(file.originalname)
        .name.replace(/[^a-zA-Z0-9]/g, "_")
        .slice(0, 40);
      const ext = path.extname(file.originalname).toLowerCase() || ".jpg";
      cb(null, `car-${name}-${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`);
    },
  });

  // Disk storage needs the public URL shape the frontend understands.
  const originalStorage = storage;
  storage = {
    _handleFile(req, file, cb) {
      originalStorage._handleFile(req, file, (err, info) => {
        if (err) return cb(err);
        cb(null, { ...info, path: `/uploads/${info.filename}` });
      });
    },
    _removeFile: originalStorage._removeFile.bind(originalStorage),
  };
}

const fileFilter = (_req, file, cb) => {
  if (ALLOWED.test(file.mimetype)) return cb(null, true);
  const err = new Error("Only JPG, PNG, GIF, WEBP or AVIF images are allowed");
  err.status = 400;
  return cb(err);
};

const upload = multer({
  storage,
  limits: { fileSize: MAX_SIZE },
  fileFilter,
});

module.exports = upload;
module.exports.uploadSingle = upload.single("car_image");
module.exports.uploadMany = upload.array("images", 6);
module.exports.hasCloudinary = hasCloudinary;
