import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import API, { getErrorMessage, getImageUrl } from "../../api/axios";
import { useAuth } from "../../context/AuthContext";
import { Icon } from "../../components/icons";
import {
  Alert,
  Badge,
  Button,
  EmptyState,
  ErrorState,
  PageHeader,
  Skeleton,
  StatCard,
} from "../../components/ui";
import { formatCurrency, formatDate, statusMeta } from "../../lib/format";

export default function CustomerDashboard() {
  const { socket, user } = useAuth();
  const [bookings, setBookings] = useState([]);
  const [savedCount, setSavedCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError("");
    try {
      const [bookingsRes, savedRes] = await Promise.all([
        API.get("/bookings"),
        API.get("/saved-cars/ids").catch(() => ({ data: [] })),
      ]);
      setBookings(Array.isArray(bookingsRes.data) ? bookingsRes.data : []);
      setSavedCount(Array.isArray(savedRes.data) ? savedRes.data.length : 0);
    } catch (err) {
      setError(getErrorMessage(err, "Could not load your dashboard"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!socket) return undefined;
    const refresh = () => load(true);
    const events = ["booking-approved", "booking-rejected", "booking-cancelled", "booking-completed"];
    events.forEach((ev) => socket.on(ev, refresh));
    return () => events.forEach((ev) => socket.off(ev, refresh));
  }, [socket, load]);

  const stats = useMemo(() => {
    const now = new Date();
    const pending = bookings.filter((b) => b.status === "pending");
    const upcoming = bookings
      .filter((b) => b.status === "approved" && new Date(`${b.end_date}T${b.end_time || "23:59"}:00`) >= now)
      .sort((a, b) => new Date(`${a.start_date}T${a.start_time}`) - new Date(`${b.start_date}T${b.start_time}`));
    const completed = bookings.filter((b) => b.status === "completed");
    const spent = bookings
      .filter((b) => b.status === "completed" || b.status === "approved")
      .reduce((sum, b) => sum + Number(b.total_price || 0), 0);
    return { pending, upcoming, completed, spent };
  }, [bookings]);

  const nextTrip = stats.upcoming[0] || null;
  const recent = bookings.slice(0, 5);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Overview"
        title={`Hello, ${String(user?.name || "").split(" ")[0] || "there"}`}
        description="Track your bookings, saved cars and upcoming trips."
        actions={
          <>
            <Link to="/cars" className="btn-accent">
              <Icon name="search" className="h-4 w-4" /> Find a car
            </Link>
            <Button variant="outline" icon="refresh" onClick={() => load(true)} loading={loading && bookings.length > 0}>
              Refresh
            </Button>
          </>
        }
      />

      {error && !bookings.length && !loading ? (
        <ErrorState message={error} onRetry={() => load()} />
      ) : (
        <>
          {error && <Alert tone="error">{error}</Alert>}

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Upcoming trips"
              value={loading ? "—" : stats.upcoming.length}
              hint={nextTrip ? `Next: ${formatDate(nextTrip.start_date)}` : "Nothing booked yet"}
              icon="calendar"
              tone="accent"
              loading={loading}
            />
            <StatCard
              label="Pending requests"
              value={loading ? "—" : stats.pending.length}
              hint={stats.pending.length ? "Awaiting owner approval" : "No open requests"}
              icon="clock"
              tone={stats.pending.length ? "warning" : "neutral"}
              loading={loading}
            />
            <StatCard
              label="Completed trips"
              value={loading ? "—" : stats.completed.length}
              hint="Ready to review after each trip"
              icon="checkCircle"
              tone="success"
              loading={loading}
            />
            <StatCard
              label="Total spent"
              value={loading ? "—" : formatCurrency(stats.spent)}
              hint="Confirmed & completed rentals"
              icon="wallet"
              tone="neutral"
              loading={loading}
            />
          </div>

          <div className="grid gap-6 xl:grid-cols-[1.35fr_1fr]">
            <section className="card p-6">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-xl text-ink">Your next trip</h2>
                <Link to="/dashboard/bookings" className="text-sm font-semibold text-clay-600 hover:underline">
                  All bookings
                </Link>
              </div>

              {loading ? (
                <div className="mt-5 space-y-3">
                  <Skeleton className="h-40 w-full rounded-2xl" />
                </div>
              ) : !nextTrip ? (
                <div className="mt-5">
                  <EmptyState
                    icon="car"
                    title="No upcoming trips"
                    description="Browse cars from local owners and send a booking request. Approved trips will appear here."
                    action={
                      <Link to="/cars" className="btn-accent">
                        Browse cars
                      </Link>
                    }
                    className="py-10"
                  />
                </div>
              ) : (
                <div className="mt-5 overflow-hidden rounded-2xl border border-cream-200 bg-cream-50">
                  <div className="flex flex-col sm:flex-row">
                    <Link to={`/cars/${nextTrip.car_id}`} className="block h-44 w-full bg-cream-200 sm:h-auto sm:w-56 sm:shrink-0">
                      {nextTrip.car_image ? (
                        <img
                          src={getImageUrl(nextTrip.car_image)}
                          alt={nextTrip.car_name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <span className="flex h-full w-full items-center justify-center text-ink-400">
                          <Icon name="car" className="h-8 w-8" />
                        </span>
                      )}
                    </Link>
                    <div className="min-w-0 flex-1 p-5">
                      <Badge tone="success" dot>
                        Confirmed
                      </Badge>
                      <h3 className="mt-2 font-display text-2xl text-ink">{nextTrip.car_name}</h3>
                      <p className="mt-1 text-sm text-ink-500">
                        with {nextTrip.owner_name} · {nextTrip.location}
                      </p>
                      <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                        <div>
                          <dt className="text-[11px] font-semibold uppercase tracking-wider text-ink-400">
                            Pickup
                          </dt>
                          <dd className="text-ink-700">
                            {formatDate(nextTrip.start_date)} · {nextTrip.start_time}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[11px] font-semibold uppercase tracking-wider text-ink-400">
                            Return
                          </dt>
                          <dd className="text-ink-700">
                            {formatDate(nextTrip.end_date)} · {nextTrip.end_time}
                          </dd>
                        </div>
                      </dl>
                      <div className="mt-5 flex flex-wrap items-center gap-2">
                        <Link
                          to={`/dashboard/messages?booking=${nextTrip.id}`}
                          className="btn-outline btn-sm"
                        >
                          <Icon name="message" className="h-3.5 w-3.5" /> Message owner
                        </Link>
                        {nextTrip.owner_phone && (
                          <a href={`tel:${nextTrip.owner_phone}`} className="btn-ghost btn-sm">
                            <Icon name="phone" className="h-3.5 w-3.5" /> {nextTrip.owner_phone}
                          </a>
                        )}
                        <span className="ml-auto font-semibold text-ink">
                          {formatCurrency(nextTrip.total_price)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </section>

            <div className="space-y-6">
              <section className="card p-6">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-xl text-ink">Saved cars</h2>
                  <Link to="/dashboard/saved" className="text-sm font-semibold text-clay-600 hover:underline">
                    View wishlist
                  </Link>
                </div>
                <p className="mt-3 font-display text-4xl text-ink">{loading ? "—" : savedCount}</p>
                <p className="text-sm text-ink-500">
                  {savedCount === 1 ? "car saved for later" : "cars saved for later"}
                </p>
                <Link to="/cars" className="btn-outline btn-sm mt-4">
                  <Icon name="heart" className="h-3.5 w-3.5" /> Find more cars
                </Link>
              </section>

              <section className="card p-6">
                <h2 className="font-display text-xl text-ink">Recent bookings</h2>
                {loading ? (
                  <div className="mt-4 space-y-3">
                    {[1, 2, 3].map((n) => (
                      <Skeleton key={n} className="h-12 w-full" />
                    ))}
                  </div>
                ) : recent.length === 0 ? (
                  <p className="mt-4 text-sm text-ink-400">No bookings yet.</p>
                ) : (
                  <ul className="mt-3 divide-y divide-cream-200">
                    {recent.map((b) => {
                      const meta = statusMeta(b.status);
                      return (
                        <li key={b.id} className="flex items-center justify-between gap-3 py-3">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-ink">{b.car_name}</p>
                            <p className="text-xs text-ink-500">
                              {formatDate(b.start_date)} → {formatDate(b.end_date)} ·{" "}
                              {formatCurrency(b.total_price)}
                            </p>
                          </div>
                          <Badge tone={meta.tone}>{meta.label}</Badge>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            </div>
          </div>

          {stats.completed.some((b) => !b.my_rating) && (
            <Alert tone="info" title="Rate your completed trips">
              You have completed rentals waiting for a review.{" "}
              <Link to="/dashboard/bookings" className="font-semibold underline">
                Leave a review
              </Link>
            </Alert>
          )}
        </>
      )}
    </div>
  );
}
