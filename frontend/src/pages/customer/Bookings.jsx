import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import API, { getErrorMessage, getImageUrl } from "../../api/axios";
import { useAuth } from "../../context/AuthContext";
import { Icon } from "../../components/icons";
import {
  Alert,
  Badge,
  Button,
  EmptyState,
  ErrorState,
  Input,
  Modal,
  PageHeader,
  Skeleton,
  StarInput,
  Stars,
  Tabs,
  Textarea,
} from "../../components/ui";
import { formatCurrency, formatDate, statusMeta } from "../../lib/format";

const TABS = [
  { key: "all", label: "All" },
  { key: "pending", label: "Pending" },
  { key: "approved", label: "Confirmed" },
  { key: "completed", label: "Completed" },
  { key: "rejected", label: "Declined" },
  { key: "cancelled", label: "Cancelled" },
];

export default function CustomerBookings() {
  const { socket } = useAuth();
  const [searchParams] = useSearchParams();

  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [tab, setTab] = useState(searchParams.get("status") || "all");
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);

  const [reviewTarget, setReviewTarget] = useState(null);
  const [review, setReview] = useState({ rating: 0, text: "" });
  const [reviewError, setReviewError] = useState("");
  const [savingReview, setSavingReview] = useState(false);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError("");
    try {
      const res = await API.get("/bookings");
      setBookings(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setError(getErrorMessage(err, "Could not load your bookings"));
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

  const cancelBooking = async () => {
    const booking = cancelTarget;
    setCancelTarget(null);
    if (!booking) return;
    setNotice("");
    setError("");
    setBusyId(booking.id);
    try {
      await API.put(`/bookings/${booking.id}/cancel`);
      setNotice("Your booking has been cancelled.");
      await load(true);
    } catch (err) {
      setError(getErrorMessage(err, "Could not cancel this booking"));
    } finally {
      setBusyId(null);
    }
  };

  const openReview = (booking) => {
    setReviewTarget(booking);
    setReview({ rating: 0, text: "" });
    setReviewError("");
  };

  const submitReview = async (e) => {
    e.preventDefault();
    if (!reviewTarget) return;
    setReviewError("");
    if (!review.rating) {
      setReviewError("Please choose a star rating");
      return;
    }
    setSavingReview(true);
    try {
      await API.post("/ratings/add", {
        booking_id: reviewTarget.id,
        rating: review.rating,
        review: review.text.trim(),
      });
      setReviewTarget(null);
      setNotice("Thanks! Your review has been published.");
      await load(true);
    } catch (err) {
      setReviewError(getErrorMessage(err, "Could not submit your review"));
    } finally {
      setSavingReview(false);
    }
  };

  const counts = useMemo(() => {
    const c = { all: bookings.length };
    bookings.forEach((b) => {
      c[b.status] = (c[b.status] || 0) + 1;
    });
    return c;
  }, [bookings]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bookings.filter((b) => {
      if (tab !== "all" && b.status !== tab) return false;
      if (!q) return true;
      return (
        String(b.car_name || "").toLowerCase().includes(q) ||
        String(b.owner_name || "").toLowerCase().includes(q) ||
        String(b.id).includes(q)
      );
    });
  }, [bookings, tab, search]);

  const canCancel = (b) =>
    ["pending", "approved"].includes(b.status) &&
    new Date(`${b.start_date}T${b.start_time || "00:00"}:00`).getTime() > Date.now();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Trips"
        title="My bookings"
        description="Track requests, coordinate with owners and review completed trips."
        actions={
          <>
            <Link to="/cars" className="btn-accent">
              <Icon name="search" className="h-4 w-4" /> Book another car
            </Link>
            <Button variant="outline" icon="refresh" onClick={() => load(true)} loading={loading && bookings.length > 0}>
              Refresh
            </Button>
          </>
        }
      />

      {notice && <Alert tone="success">{notice}</Alert>}
      {error && <Alert tone="error">{error}</Alert>}

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={TABS.map((t) => ({ ...t, count: counts[t.key] || 0 }))}
        />
        <div className="relative lg:w-72">
          <Icon
            name="search"
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400"
          />
          <Input
            aria-label="Search bookings"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search car, owner or #id"
            className="py-2.5 pl-10"
          />
        </div>
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((n) => (
            <Skeleton key={n} className="h-44 w-full rounded-2xl" />
          ))}
        </div>
      ) : error && bookings.length === 0 ? (
        <ErrorState message={error} onRetry={() => load()} />
      ) : visible.length === 0 ? (
        <EmptyState
          icon="calendar"
          title={bookings.length === 0 ? "You haven’t booked a car yet" : "No bookings in this view"}
          description={
            bookings.length === 0
              ? "Find a car you like, pick your dates and send a request. It only takes a minute."
              : "Try another status tab or clear your search."
          }
          action={
            bookings.length === 0 ? (
              <Link to="/cars" className="btn-accent">
                Browse cars
              </Link>
            ) : null
          }
        />
      ) : (
        <ul className="space-y-4">
          {visible.map((b) => {
            const meta = statusMeta(b.status);
            const busy = busyId === b.id;
            const cancellable = canCancel(b);
            return (
              <li key={b.id} className="card overflow-hidden">
                <div className="flex flex-col gap-5 p-5">
                  <div className="flex flex-col gap-4 sm:flex-row">
                    <Link
                      to={`/cars/${b.car_id}`}
                      className="h-28 w-full shrink-0 overflow-hidden rounded-xl bg-cream-200 sm:h-24 sm:w-36"
                    >
                      {b.car_image ? (
                        <img src={getImageUrl(b.car_image)} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <span className="flex h-full w-full items-center justify-center text-ink-400">
                          <Icon name="car" className="h-7 w-7" />
                        </span>
                      )}
                    </Link>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold uppercase tracking-wider text-ink-400">
                            Booking #{b.id}
                          </p>
                          <h2 className="truncate font-display text-xl text-ink">{b.car_name}</h2>
                          <p className="mt-0.5 text-sm text-ink-500">
                            Owner: {b.owner_name} · {b.location}
                          </p>
                        </div>
                        <Badge tone={meta.tone} dot>
                          {meta.label}
                        </Badge>
                      </div>

                      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-4">
                        <div>
                          <dt className="text-[11px] font-semibold uppercase tracking-wider text-ink-400">
                            Pickup
                          </dt>
                          <dd className="text-ink-700">
                            {formatDate(b.start_date)} · {b.start_time}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[11px] font-semibold uppercase tracking-wider text-ink-400">
                            Return
                          </dt>
                          <dd className="text-ink-700">
                            {formatDate(b.end_date)} · {b.end_time}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[11px] font-semibold uppercase tracking-wider text-ink-400">
                            Distance
                          </dt>
                          <dd className="text-ink-700">{Number(b.distance)} km</dd>
                        </div>
                        <div>
                          <dt className="text-[11px] font-semibold uppercase tracking-wider text-ink-400">
                            Total
                          </dt>
                          <dd className="font-semibold text-ink">{formatCurrency(b.total_price)}</dd>
                        </div>
                      </dl>

                      {b.status === "pending" && (
                        <p className="mt-3 flex items-start gap-2 rounded-xl bg-amber/10 px-3 py-2 text-xs text-amber">
                          <Icon name="clock" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                          Waiting for {b.owner_name} to approve your request. You can message them below.
                        </p>
                      )}

                      {b.status === "rejected" && (
                        <p className="mt-3 rounded-xl bg-brick/10 px-3 py-2 text-xs text-brick">
                          The owner declined this request. Feel free to browse other cars or message the owner
                          for another date.
                        </p>
                      )}

                      {b.status === "completed" && b.my_rating && (
                        <div className="mt-3 rounded-xl bg-cream-100 px-3 py-2.5">
                          <div className="flex items-center gap-2">
                            <Stars value={b.my_rating} size="sm" />
                            <span className="text-xs font-semibold text-ink-600">Your review</span>
                          </div>
                          {b.my_review && (
                            <p className="mt-1.5 text-xs leading-5 text-ink-600">{b.my_review}</p>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 border-t border-cream-200 pt-4">
                    <Link to={`/dashboard/messages?booking=${b.id}`} className="btn-outline btn-sm">
                      <Icon name="message" className="h-3.5 w-3.5" /> Message owner
                    </Link>
                    {b.owner_phone && (
                      <a href={`tel:${b.owner_phone}`} className="btn-ghost btn-sm">
                        <Icon name="phone" className="h-3.5 w-3.5" /> Call
                      </a>
                    )}
                    {b.status === "completed" && !b.my_rating && (
                      <Button size="sm" variant="accent" icon="star" onClick={() => openReview(b)}>
                        Leave a review
                      </Button>
                    )}
                    {cancellable && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-brick hover:bg-brick/5"
                        icon="xCircle"
                        loading={busy}
                        onClick={() => setCancelTarget(b)}
                      >
                        Cancel booking
                      </Button>
                    )}
                    {["pending", "approved"].includes(b.status) && !cancellable && (
                      <span className="text-xs text-ink-400">This rental has started and can’t be cancelled.</span>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* Cancel confirmation */}
      <Modal
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        title="Cancel this booking?"
        subtitle={cancelTarget ? `${cancelTarget.car_name} · ${formatDate(cancelTarget.start_date)}` : ""}
        footer={
          <>
            <Button variant="outline" onClick={() => setCancelTarget(null)}>
              Keep booking
            </Button>
            <Button variant="danger" icon="xCircle" onClick={cancelBooking}>
              Yes, cancel it
            </Button>
          </>
        }
      >
        <p className="text-sm leading-6 text-ink-600">
          The owner will be notified and the car will become available to other renters for these dates.
          This can’t be undone.
        </p>
      </Modal>

      {/* Review modal */}
      <Modal
        open={Boolean(reviewTarget)}
        onClose={() => setReviewTarget(null)}
        title="Leave a review"
        subtitle={reviewTarget ? reviewTarget.car_name : ""}
        footer={
          <>
            <Button variant="outline" onClick={() => setReviewTarget(null)}>
              Cancel
            </Button>
            <Button variant="accent" icon="star" loading={savingReview} onClick={submitReview}>
              Publish review
            </Button>
          </>
        }
      >
        <form onSubmit={submitReview} className="space-y-5" noValidate>
          {reviewError && <Alert tone="error">{reviewError}</Alert>}
          <div>
            <p className="label">Your rating</p>
            <StarInput value={review.rating} onChange={(n) => setReview((r) => ({ ...r, rating: n }))} />
            <p className="mt-1 text-xs text-ink-400">
              {["", "Poor", "Fair", "Good", "Very good", "Excellent"][review.rating] || "Tap a star to rate"}
            </p>
          </div>
          <div>
            <label htmlFor="review-text" className="label">
              Your review (optional)
            </label>
            <Textarea
              id="review-text"
              rows={4}
              value={review.text}
              onChange={(e) => setReview((r) => ({ ...r, text: e.target.value }))}
              placeholder="How was the car and the handover experience?"
              maxLength={2000}
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}
