/**
 * Small shared helpers. Keeping validation and response shapes in one place
 * makes every endpoint behave consistently for the frontend.
 */

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const badRequest = (message) => new HttpError(400, message);
const unauthorized = (message = "Authentication required") => new HttpError(401, message);
const forbidden = (message = "You do not have access to this resource") => new HttpError(403, message);
const notFound = (message = "Not found") => new HttpError(404, message);
const conflict = (message) => new HttpError(409, message);

const isEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(value || "").trim());

const isPhone = (value) => /^[+()\d][\d\s\-()]{6,19}$/.test(String(value || "").trim());

const toInt = (value, fallback) => {
  const n = parseInt(value, 10);
  return Number.isFinite(n) ? n : fallback;
};

const toNumber = (value) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : NaN;
};

const round2 = (value) => Math.round(Number(value || 0) * 100) / 100;

/** ISO date (YYYY-MM-DD) that actually exists. */
const isDate = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ""))) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime());
};

const isTime = (value) => /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(String(value || ""));

/** Combines a date + time into a comparable timestamp (server local-free, UTC). */
const toTimestamp = (date, time) => new Date(`${date}T${(time || "00:00").slice(0, 5)}:00`);

const pagination = (query, defaultLimit = 12) => {
  const page = Math.max(1, toInt(query.page, 1));
  const limit = Math.min(48, Math.max(1, toInt(query.limit, defaultLimit)));
  return { page, limit, offset: (page - 1) * limit };
};

/** Wraps async handlers so rejected promises reach the error middleware. */
const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

module.exports = {
  HttpError,
  badRequest,
  unauthorized,
  forbidden,
  notFound,
  conflict,
  isEmail,
  isPhone,
  toInt,
  toNumber,
  round2,
  isDate,
  isTime,
  toTimestamp,
  pagination,
  asyncHandler,
};
