import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import API, { getErrorMessage, getImageUrl } from "../api/axios";
import { useAuth } from "../context/AuthContext";
import { Icon } from "../components/icons";
import {
  Alert,
  Avatar,
  Badge,
  Button,
  Skeleton,
  Stars,
} from "../components/ui";
import {
  carImages,
  cn,
  formatCurrency,
  formatDate,
  formatDateTime,
  todayStr,
} from "../lib/format";

const DEFAULT_TIMES = { start: "10:00", end: "18:00" };

export default function CarDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isCustomer, isOwner, isAuthenticated } = useAuth();

  const [car, setCar] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notFound, setNotFound] = useState(false);

  const [activeImage, setActiveImage] = useState(0);
  const [saved, setSaved] = useState(false);
  const [savingToggle, setSavingToggle] = useState(false);
  const [saveError, setSaveError] = useState("");

  const [booking, setBooking] = useState({
    start_date: todayStr(),
    start_time: DEFAULT_TIMES.start,
    end_date: todayStr(),
    end_time: "20:00",
    distance: "",
  });
  const [bookingErrors, setBookingErrors] = useState({});
  const [bookingError, setBookingError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [bookingSuccess, setBookingSuccess] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    setNotFound(false);
    try {
      const res = await API.get(`/cars/${id}`);
      setCar(res.data);
      setActiveImage(0);
    } catch (err) {
      if (err.response?.status === 404) setNotFound(true);
      else setError(getErrorMessage(err, "Could not load this car"));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!isCustomer) {
      setSaved(false);
      return;
    }
    API.get("/saved-cars/ids")
      .then((res) => setSaved((res.data || []).map(Number).includes(Number(id))))
      .catch(() => {});
  }, [isCustomer, id]);

  const images = useMemo(() => carImages(car), [car]);
  const isOwnCar = Boolean(car && user && Number(car.owner_id) === Number(user.id));

  const totalPrice = useMemo(() => {
    const d = Number(booking.distance);
    const p = Number(car?.price_per_km);
    if (!Number.isFinite(d) || d <= 0 || !Number.isFinite(p)) return 0;
    return Math.round(d * p * 100) / 100;
  }, [booking.distance, car]);

  const setField = (key) => (e) => {
    const value = e.target.value;
    setBooking((prev) => {
      const next = { ...prev, [key]: value };
      if (key === "start_date" && next.end_date && next.end_date < value) next.end_date = value;
      return next;
    });
    setBookingErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const toggleSave = async () => {
    if (!isCustomer || savingToggle) return;
    setSaveError("");
    setSavingToggle(true);
    try {
      if (saved) {
        await API.delete(`/saved-cars/${car.id}`);
        setSaved(false);
      } else {
        await API.post(`/saved-cars/${car.id}`);
        setSaved(true);
      }
    } catch (err) {
      setSaveError(getErrorMessage(err, "Could not update your saved cars"));
    } finally {
      setSavingToggle(false);
    }
  };

  const validateBooking = () => {
    const errors = {};
    if (!booking.start_date) errors.start_date = "Choose a pickup date";
    if (!booking.start_time) errors.start_time = "Choose a pickup time";
    if (!booking.end_date) errors.end_date = "Choose a return date";
    if (!booking.end_time) errors.end_time = "Choose a return time";
    if (booking.start_date && booking.end_date) {
      const start = new Date(`${booking.start_date}T${booking.start_time || "00:00"}:00`);
      const end = new Date(`${booking.end_date}T${booking.end_time || "00:00"}:00`);
      if (Number.isFinite(end.getTime()) && Number.isFinite(start.getTime()) && end <= start) {
        errors.end_date = "Return must be after pickup";
      }
    }
    const distance = Number(booking.distance);
    if (!booking.distance) errors.distance = "Enter the estimated distance";
    else if (!Number.isFinite(distance) || distance <= 0) errors.distance = "Distance must be a positive number";
    else if (distance > 5000) errors.distance = "Maximum estimated distance is 5000 km";
    return errors;
  };

  const submitBooking = async (e) => {
    e.preventDefault();
    setBookingError("");
    setBookingSuccess(null);
    const errors = validateBooking();
    setBookingErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    try {
      const res = await API.post("/bookings", {
        car_id: car.id,
        start_date: booking.start_date,
        start_time: booking.start_time,
        end_date: booking.end_date,
        end_time: booking.end_time,
        distance: Number(booking.distance),
      });
      setBookingSuccess(res.data.booking || res.data);
      setBooking((prev) => ({ ...prev, distance: "" }));
    } catch (err) {
      setBookingError(getErrorMessage(err, "Could not send your booking request"));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <Skeleton className="h-5 w-40" />
        <div className="mt-6 grid gap-8 lg:grid-cols-[1.4fr_1fr]">
          <div className="space-y-4">
            <Skeleton className="h-[23rem] w-full rounded-2xl" />
            <div className="grid grid-cols-4 gap-3">
              {[1, 2, 3, 4].map((n) => (
                <Skeleton key={n} className="h-20 w-full" />
              ))}
            </div>
          </div>
          <div className="space-y-4">
            <Skeleton className="h-8 w-2/3" />
            <Skeleton className="h-5 w-1/2" />
            <Skeleton className="h-40 w-full rounded-2xl" />
            <Skeleton className="h-64 w-full rounded-2xl" />
          </div>
        </div>
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="mx-auto flex min-h-[55vh] max-w-lg flex-col items-center justify-center px-4 text-center">
        <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-clay-100 text-clay-600">
          <Icon name="car" className="h-7 w-7" />
        </span>
        <h1 className="mt-5 font-display text-3xl text-ink">Car not found</h1>
        <p className="mt-2 text-sm text-ink-500">
          This listing may have been removed or the link is incorrect.
        </p>
        <Link to="/cars" className="btn-primary mt-6">
          Browse other cars
        </Link>
      </div>
    );
  }

  if (error || !car) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20">
        <Alert tone="error" title="Could not load this car" action={<Button size="sm" variant="outline" onClick={load}>Retry</Button>}>
          {error}
        </Alert>
      </div>
    );
  }

  const specs = [
    { label: "Brand", value: car.brand, icon: "car" },
    { label: "Category", value: car.category, icon: "list" },
    { label: "Fuel type", value: car.fuel_type, icon: "fuel" },
    { label: "Transmission", value: car.transmission, icon: "gear" },
    { label: "Seats", value: car.seats ? `${car.seats} seats` : null, icon: "users" },
    { label: "Location", value: car.location, icon: "mapPin" },
  ].filter((s) => s.value);

  const bookedRanges = Array.isArray(car.booked_ranges) ? car.booked_ranges : [];
  const reviews = Array.isArray(car.reviews) ? car.reviews : [];
  const totalRatings = Number(car.total_ratings) || 0;
  const active = car.is_active !== false;

  return (
    <div className="bg-cream-100 pb-16">
      <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
        {/* Breadcrumb */}
        <nav className="flex flex-wrap items-center gap-1.5 text-xs text-ink-500" aria-label="Breadcrumb">
          <Link to="/" className="hover:text-ink">
            Home
          </Link>
          <Icon name="chevronRight" className="h-3.5 w-3.5" />
          <Link to="/cars" className="hover:text-ink">
            Cars
          </Link>
          <Icon name="chevronRight" className="h-3.5 w-3.5" />
          <span className="font-medium text-ink">{car.car_name}</span>
        </nav>

        <div className="mt-5 grid gap-8 lg:grid-cols-[1.4fr_1fr] lg:items-start">
          {/* Left: gallery + details */}
          <div className="min-w-0 space-y-8">
            <div>
              <div className="relative overflow-hidden rounded-2xl border border-cream-300 bg-cream-200 shadow-card">
                {images.length > 0 ? (
                  <img
                    src={getImageUrl(images[activeImage] || images[0])}
                    alt={car.car_name}
                    className="h-72 w-full object-cover sm:h-[26rem]"
                    onError={(e) => {
                      e.currentTarget.style.display = "none";
                    }}
                  />
                ) : (
                  <div className="flex h-72 flex-col items-center justify-center gap-2 text-ink-400 sm:h-[26rem]">
                    <Icon name="image" className="h-12 w-12" />
                    <span className="text-sm">No photos for this car</span>
                  </div>
                )}
                {!active && (
                  <div className="absolute inset-0 flex items-center justify-center bg-ink/55">
                    <Badge tone="danger" className="bg-white px-4 py-2 text-sm">
                      Currently unavailable
                    </Badge>
                  </div>
                )}
                {isCustomer && (
                  <button
                    type="button"
                    onClick={toggleSave}
                    disabled={savingToggle}
                    aria-pressed={saved}
                    aria-label={saved ? "Remove from saved cars" : "Save this car"}
                    className="absolute right-4 top-4 inline-flex h-11 w-11 items-center justify-center rounded-full bg-white/95 text-ink shadow-sm transition hover:scale-105 disabled:opacity-60"
                  >
                    <Icon name="heart" className={cn("h-5 w-5", saved ? "fill-clay-500 text-clay-500" : "text-ink-500")} />
                  </button>
                )}
              </div>

              {images.length > 1 && (
                <div className="mt-3 grid grid-cols-4 gap-3 sm:grid-cols-5">
                  {images.map((img, idx) => (
                    <button
                      key={img}
                      type="button"
                      onClick={() => setActiveImage(idx)}
                      aria-label={`View photo ${idx + 1}`}
                      aria-current={idx === activeImage ? "true" : undefined}
                      className={cn(
                        "overflow-hidden rounded-xl border-2 bg-cream-200 transition",
                        idx === activeImage ? "border-clay-500" : "border-transparent hover:border-clay-200"
                      )}
                    >
                      <img src={getImageUrl(img)} alt="" className="h-16 w-full object-cover sm:h-20" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {saveError && <Alert tone="error">{saveError}</Alert>}

            <section>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-clay-500">
                    {[car.brand, car.category].filter(Boolean).join(" · ") || "Car listing"}
                  </p>
                  <h1 className="mt-1 font-display text-3xl text-ink sm:text-4xl">{car.car_name}</h1>
                  <p className="mt-2 flex items-center gap-1.5 text-sm text-ink-500">
                    <Icon name="mapPin" className="h-4 w-4" />
                    {car.location}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-display text-3xl text-ink">
                    {formatCurrency(car.price_per_km, { decimals: 0 })}
                    <span className="font-sans text-sm font-medium text-ink-500"> /km</span>
                  </p>
                  {totalRatings > 0 ? (
                    <div className="mt-1 flex justify-end">
                      <Stars value={car.avg_rating} count={totalRatings} size="sm" />
                    </div>
                  ) : (
                    <p className="mt-1 text-xs text-ink-400">No reviews yet</p>
                  )}
                </div>
              </div>

              {specs.length > 0 && (
                <div className="card mt-6 grid grid-cols-2 gap-5 p-5 sm:grid-cols-3">
                  {specs.map((s) => (
                    <div key={s.label} className="flex items-center gap-3">
                      <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cream-100 text-clay-600">
                        <Icon name={s.icon} className="h-5 w-5" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-400">
                          {s.label}
                        </p>
                        <p className="truncate text-sm font-medium text-ink">{s.value}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {car.description && (
                <div className="card mt-6 p-6">
                  <h2 className="font-display text-xl text-ink">About this car</h2>
                  <p className="mt-3 whitespace-pre-line text-sm leading-7 text-ink-700">{car.description}</p>
                </div>
              )}
            </section>

            {/* Reviews */}
            <section className="card p-6">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl text-ink">Renter reviews</h2>
                  <p className="mt-1 text-sm text-ink-500">
                    Only customers who completed a rental can leave a review.
                  </p>
                </div>
                {totalRatings > 0 && (
                  <div className="flex items-center gap-2">
                    <span className="font-display text-3xl text-ink">{Number(car.avg_rating || 0).toFixed(1)}</span>
                    <Stars value={car.avg_rating} count={totalRatings} size="sm" />
                  </div>
                )}
              </div>

              {reviews.length === 0 ? (
                <p className="mt-6 rounded-xl border border-dashed border-cream-300 bg-cream-50 px-4 py-8 text-center text-sm text-ink-400">
                  No reviews yet — be the first after your rental.
                </p>
              ) : (
                <ul className="mt-5 space-y-4">
                  {reviews.map((r) => (
                    <li key={r.id} className="rounded-xl border border-cream-200 bg-cream-50 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <Avatar name={r.reviewer_name} size="sm" />
                          <div>
                            <p className="text-sm font-semibold text-ink">{r.reviewer_name}</p>
                            <p className="text-xs text-ink-400">{formatDate(r.created_at)}</p>
                          </div>
                        </div>
                        <Stars value={r.rating} size="sm" />
                      </div>
                      {r.review && <p className="mt-3 text-sm leading-6 text-ink-700">{r.review}</p>}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {/* Right: booking + owner */}
          <aside className="space-y-6 lg:sticky lg:top-24">
            <div className="card p-6">
              <div className="flex items-baseline justify-between gap-2">
                <p className="font-display text-2xl text-ink">Book this car</p>
                <p className="text-sm text-ink-500">
                  {formatCurrency(car.price_per_km, { decimals: 0 })}
                  <span className="text-xs">/km</span>
                </p>
              </div>

              {!active ? (
                <Alert tone="warning" className="mt-4">
                  This car is currently unavailable for new bookings.
                </Alert>
              ) : !isAuthenticated ? (
                <div className="mt-5 space-y-3">
                  <p className="text-sm leading-6 text-ink-500">
                    Sign in with a customer account to send a booking request to the owner.
                  </p>
                  <Button
                    variant="accent"
                    className="w-full"
                    onClick={() => navigate("/login", { state: { from: location } })}
                  >
                    Sign in to book
                  </Button>
                  <p className="text-center text-xs text-ink-400">
                    New here?{" "}
                    <Link to="/register?role=customer" className="font-semibold text-clay-600 hover:underline">
                      Create a customer account
                    </Link>
                  </p>
                </div>
              ) : isOwner ? (
                <Alert tone="info" className="mt-4">
                  {isOwnCar
                    ? "This is your listing. Customers will be able to request bookings from this page."
                    : "You’re signed in as an owner. Sign in with a customer account to book a car."}
                </Alert>
              ) : (
                <form onSubmit={submitBooking} className="mt-5 space-y-4" noValidate>
                  {bookingSuccess && (
                    <Alert tone="success" title="Booking request sent">
                      <p>
                        {formatCurrency(bookingSuccess.total_price)} for {bookingSuccess.distance} km — the owner
                        has been notified.
                      </p>
                      <Link to="/dashboard/bookings" className="mt-2 inline-block font-semibold underline">
                        View my bookings
                      </Link>
                    </Alert>
                  )}

                  {bookingError && <Alert tone="error">{bookingError}</Alert>}

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="bk-start-date" className="label">
                        Pickup date
                      </label>
                      <input
                        id="bk-start-date"
                        type="date"
                        min={todayStr()}
                        value={booking.start_date}
                        onChange={setField("start_date")}
                        className={cn("input", bookingErrors.start_date && "border-brick")}
                      />
                      {bookingErrors.start_date && (
                        <p className="mt-1 text-xs text-brick">{bookingErrors.start_date}</p>
                      )}
                    </div>
                    <div>
                      <label htmlFor="bk-start-time" className="label">
                        Pickup time
                      </label>
                      <input
                        id="bk-start-time"
                        type="time"
                        value={booking.start_time}
                        onChange={setField("start_time")}
                        className={cn("input", bookingErrors.start_time && "border-brick")}
                      />
                      {bookingErrors.start_time && (
                        <p className="mt-1 text-xs text-brick">{bookingErrors.start_time}</p>
                      )}
                    </div>
                    <div>
                      <label htmlFor="bk-end-date" className="label">
                        Return date
                      </label>
                      <input
                        id="bk-end-date"
                        type="date"
                        min={booking.start_date || todayStr()}
                        value={booking.end_date}
                        onChange={setField("end_date")}
                        className={cn("input", bookingErrors.end_date && "border-brick")}
                      />
                      {bookingErrors.end_date && (
                        <p className="mt-1 text-xs text-brick">{bookingErrors.end_date}</p>
                      )}
                    </div>
                    <div>
                      <label htmlFor="bk-end-time" className="label">
                        Return time
                      </label>
                      <input
                        id="bk-end-time"
                        type="time"
                        value={booking.end_time}
                        onChange={setField("end_time")}
                        className={cn("input", bookingErrors.end_time && "border-brick")}
                      />
                      {bookingErrors.end_time && (
                        <p className="mt-1 text-xs text-brick">{bookingErrors.end_time}</p>
                      )}
                    </div>
                  </div>

                  <div>
                    <label htmlFor="bk-distance" className="label">
                      Estimated distance (km)
                    </label>
                    <input
                      id="bk-distance"
                      type="number"
                      min="1"
                      max="5000"
                      step="1"
                      value={booking.distance}
                      onChange={setField("distance")}
                      placeholder="e.g. 120"
                      className={cn("input", bookingErrors.distance && "border-brick")}
                    />
                    {bookingErrors.distance ? (
                      <p className="mt-1 text-xs text-brick">{bookingErrors.distance}</p>
                    ) : (
                      <p className="mt-1 text-xs text-ink-400">
                        Total = distance × {formatCurrency(car.price_per_km, { decimals: 0 })} per km.
                      </p>
                    )}
                  </div>

                  <div className="rounded-xl bg-cream-100 p-4">
                    <div className="flex items-center justify-between text-sm text-ink-500">
                      <span>Estimated total</span>
                      <span className="font-display text-2xl text-ink">{formatCurrency(totalPrice)}</span>
                    </div>
                    <p className="mt-1 text-xs text-ink-400">
                      You won’t be charged until the owner approves your request.
                    </p>
                  </div>

                  <Button type="submit" variant="accent" loading={submitting} className="w-full" icon="calendar">
                    Send booking request
                  </Button>
                </form>
              )}

              {bookedRanges.length > 0 && (
                <div className="mt-5 border-t border-cream-200 pt-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-ink-400">
                    Already booked periods
                  </p>
                  <ul className="mt-2 space-y-1.5 text-xs text-ink-600">
                    {bookedRanges.slice(0, 6).map((r, i) => (
                      <li key={`${r.start_date}-${i}`} className="flex items-center gap-2">
                        <span className="h-1.5 w-1.5 rounded-full bg-clay-500" />
                        {formatDate(r.start_date)} → {formatDate(r.end_date)}
                        <span className="text-ink-400">({r.status === "pending" ? "requested" : "confirmed"})</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* Owner */}
            <div className="card p-5">
              <div className="flex items-center gap-3">
                <Avatar name={car.owner_name} size="lg" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-wider text-ink-400">Listed by</p>
                  <p className="truncate font-semibold text-ink">{car.owner_name}</p>
                  {car.owner_since && (
                    <p className="text-xs text-ink-400">Host since {formatDate(car.owner_since)}</p>
                  )}
                </div>
              </div>
              <p className="mt-4 text-xs leading-5 text-ink-500">
                Once your booking is approved, you can message {car.owner_name} directly from your bookings to
                arrange pickup details.
              </p>
            </div>

            {car.updated_at && (
              <p className="text-center text-xs text-ink-400">
                Listing last updated {formatDateTime(car.updated_at)}
              </p>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}
