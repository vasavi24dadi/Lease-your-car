import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import API, { getErrorMessage, getImageUrl } from "../../api/axios";
import { useAuth } from "../../context/AuthContext";
import { Icon } from "../../components/icons";
import {
  Alert,
  Avatar,
  Badge,
  Button,
  EmptyState,
  ErrorState,
  Input,
  Modal,
  PageHeader,
  Skeleton,
  Tabs,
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

export default function OwnerBookings() {
  const { socket } = useAuth();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [tab, setTab] = useState("all");
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [confirm, setConfirm] = useState(null);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError("");
    try {
      const res = await API.get("/bookings/owner");
      setBookings(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setError(getErrorMessage(err, "Could not load bookings"));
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
    socket.on("new-booking", refresh);
    return () => socket.off("new-booking", refresh);
  }, [socket, load]);

  const runAction = async (booking, action, successText) => {
    setNotice("");
    setError("");
    setBusyId(booking.id);
    try {
      if (action === "approve") await API.put(`/bookings/${booking.id}/approve`);
      else if (action === "reject") await API.put(`/bookings/${booking.id}/reject`);
      else if (action === "cancel") await API.put(`/bookings/${booking.id}/cancel`);
      else if (action === "complete") {
        await API.put(`/bookings/${booking.id}/status`, { status: "completed" });
      }
      setNotice(successText);
      await load(true);
    } catch (err) {
      setError(getErrorMessage(err, "Could not update this booking"));
    } finally {
      setBusyId(null);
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
        String(b.customer_name || "").toLowerCase().includes(q) ||
        String(b.car_name || "").toLowerCase().includes(q) ||
        String(b.id).includes(q)
      );
    });
  }, [bookings, tab, search]);

  const completeConfirm = async () => {
    const booking = confirm;
    setConfirm(null);
    if (booking) await runAction(booking, "complete", "Booking marked as completed.");
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Reservations"
        title="Bookings"
        description="Review requests, confirm trips and mark completed rentals."
        actions={
          <Button variant="outline" icon="refresh" onClick={() => load(true)} loading={loading && bookings.length > 0}>
            Refresh
          </Button>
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
            placeholder="Search customer, car or #id"
            className="pl-10 py-2.5"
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
          title={bookings.length === 0 ? "No bookings yet" : "No bookings in this view"}
          description={
            bookings.length === 0
              ? "When a customer requests one of your cars, it will show up here for approval."
              : "Try a different status tab or clear your search."
          }
          action={
            bookings.length === 0 ? (
              <Link to="/owner/cars" className="btn-outline">
                View my cars
              </Link>
            ) : null
          }
        />
      ) : (
        <ul className="space-y-4">
          {visible.map((b) => {
            const meta = statusMeta(b.status);
            const busy = busyId === b.id;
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
                        </div>
                        <Badge tone={meta.tone} dot>
                          {meta.label}
                        </Badge>
                      </div>

                      <div className="mt-3 flex items-center gap-2.5">
                        <Avatar name={b.customer_name} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-ink">{b.customer_name}</p>
                          <p className="truncate text-xs text-ink-500">
                            {b.customer_phone || "No phone"} · {b.customer_email || "No email"}
                          </p>
                        </div>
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
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 border-t border-cream-200 pt-4">
                    {b.status === "pending" && (
                      <>
                        <Button
                          size="sm"
                          variant="accent"
                          icon="check"
                          loading={busy}
                          disabled={busyId !== null}
                          onClick={() => runAction(b, "approve", "Booking approved — the customer has been notified.")}
                        >
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          icon="x"
                          disabled={busyId !== null}
                          onClick={() => runAction(b, "reject", "Booking declined — the customer has been notified.")}
                        >
                          Decline
                        </Button>
                      </>
                    )}
                    {b.status === "approved" && (
                      <>
                        <Button
                          size="sm"
                          variant="primary"
                          icon="checkCircle"
                          disabled={busyId !== null}
                          onClick={() => setConfirm(b)}
                        >
                          Mark completed
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          icon="xCircle"
                          disabled={busyId !== null}
                          onClick={() => runAction(b, "cancel", "Booking cancelled.")}
                        >
                          Cancel booking
                        </Button>
                      </>
                    )}
                    {b.status === "pending" && (
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={busyId !== null}
                        onClick={() => runAction(b, "cancel", "Booking cancelled.")}
                      >
                        Cancel request
                      </Button>
                    )}

                    <Link to={`/owner/messages?booking=${b.id}`} className="btn-outline btn-sm">
                      <Icon name="message" className="h-3.5 w-3.5" /> Message customer
                    </Link>

                    {b.customer_phone && (
                      <a href={`tel:${b.customer_phone}`} className="btn-ghost btn-sm">
                        <Icon name="phone" className="h-3.5 w-3.5" /> Call
                      </a>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Modal
        open={Boolean(confirm)}
        onClose={() => setConfirm(null)}
        title="Mark this rental as completed?"
        subtitle={confirm ? `${confirm.car_name} · ${confirm.customer_name}` : ""}
        footer={
          <>
            <Button variant="outline" onClick={() => setConfirm(null)}>
              Not yet
            </Button>
            <Button variant="accent" icon="checkCircle" onClick={completeConfirm}>
              Yes, mark completed
            </Button>
          </>
        }
      >
        <p className="text-sm leading-6 text-ink-600">
          Completed rentals count toward your earnings and allow the customer to leave a review. This
          cannot be undone.
        </p>
      </Modal>
    </div>
  );
}
