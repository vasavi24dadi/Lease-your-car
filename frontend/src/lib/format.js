export const cn = (...classes) => classes.filter(Boolean).join(" ");

export const formatCurrency = (value, { decimals = 0 } = {}) => {
  const n = Number(value);
  if (!Number.isFinite(n)) return "₹0";
  return `₹${n.toLocaleString("en-IN", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
};

const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

/** Parses "YYYY-MM-DD" without timezone drift. */
export const parseDate = (value) => {
  if (!value) return null;
  const str = String(value).slice(0, 10);
  const [y, m, d] = str.split("-").map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
};

export const formatDate = (value) => {
  const d = value instanceof Date ? value : parseDate(value);
  if (!d || Number.isNaN(d.getTime())) return "—";
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
};

export const formatDateShort = (value) => {
  const d = value instanceof Date ? value : parseDate(value);
  if (!d || Number.isNaN(d.getTime())) return "—";
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
};

export const formatDateTime = (value) => {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}, ${d.toLocaleTimeString(
    [],
    { hour: "2-digit", minute: "2-digit" }
  )}`;
};

export const timeAgo = (value) => {
  if (!value) return "";
  const d = new Date(value);
  const diff = Math.max(0, Date.now() - d.getTime());
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return formatDate(d);
};

export const monthLabel = (ym) => {
  if (!ym) return "";
  const [y, m] = ym.split("-");
  return `${MONTHS[Number(m) - 1] || m} ${String(y).slice(2)}`;
};

export const todayStr = () => {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

export const STATUS_META = {
  pending: { label: "Pending", tone: "warning" },
  approved: { label: "Confirmed", tone: "success" },
  completed: { label: "Completed", tone: "info" },
  rejected: { label: "Declined", tone: "danger" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};

export const statusMeta = (status) =>
  STATUS_META[status] || { label: status || "Unknown", tone: "neutral" };

/** Returns every unique image reference for a car (primary first). */
export const carImages = (car) => {
  if (!car) return [];
  const list = [];
  if (car.car_image) list.push(car.car_image);
  if (Array.isArray(car.images)) {
    car.images.forEach((img) => {
      if (img && !list.includes(img)) list.push(img);
    });
  }
  return list;
};

export const initials = (name) =>
  String(name || "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("") || "U";

export const CAR_FIELDS = {
  categories: [
    "Sedan",
    "SUV",
    "Hatchback",
    "MUV",
    "Coupe",
    "Convertible",
    "Luxury",
    "Electric",
    "Van",
  ],
  fuelTypes: ["Petrol", "Diesel", "Electric", "Hybrid", "CNG"],
  transmissions: ["Manual", "Automatic"],
};
