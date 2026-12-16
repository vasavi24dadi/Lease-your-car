import React, { useCallback, useEffect, useState } from "react";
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
import {
  formatCurrency,
  formatDate,
  formatDateShort,
  monthLabel,
  statusMeta,
  timeAgo,
} from "../../lib/format";

export default function OwnerDashboard() {
  const { socket, user } = useAuth();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [actionError, setActionError] = useState("");

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError("");
    try {
      const res = await API.get("/bookings/owner/stats");
      setStats(res.data);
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
    socket.on("new-booking", refresh);
    socket.on("booking-cancelled", refresh);
    return () => {
      socket.off("new-booking", refresh);
      socket.off("booking-cancelled", refresh);
    };
  }, [socket, load]);

  const act = async (bookingId, action) => {
    setActionError("");
    setBusyId(bookingId);
    try {
      await API.put(`/bookings/${bookingId}/${action}`);
      await load(true);
    } catch (err) {
      setActionError(getErrorMessage(err, `Could not ${action} this booking`));
    } finally {
      setBusyId(null);
    }
  };

  const pendingBookings = (stats?.recentBookings || []).filter((b) => b.status === "pending");
  const monthly = stats?.earningsByMonth || [];
  const maxMonthly = Math.max(1, ...monthly.map((m) => Number(m.gross) || 0));
  const statusSummary = stats?.statusSummary || [];
  const totalStatus = Math.max(1, statusSummary.reduce((sum, s) => sum + s.count, 0));

  const statusTone = {
    pending: "bg-amber",
    approved: "bg-moss",
    completed: "bg-blue-500",
    rejected: "bg-brick",
    cancelled: "bg-ink-300",
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Overview"
        title={`Welcome back, ${String(user?.name || "").split(" ")[0] || "owner"}`}
        description="A live snapshot of your listings, requests and earnings."
        actions={
          <>
            <Link to="/owner/cars/new" className="btn-accent">
              <Icon name="plus" className="h-4 w-4" /> Add a car
            </Link>
            <Button variant="outline" icon="refresh" onClick={() => load(true)} loading={loading && Boolean(stats)}>
              Refresh
            </Button>
          </>
        }
      />

      {error && !stats ? (
        <ErrorState message={error} onRetry={() => load()} />
      ) : (
        <>
          {actionError && <Alert tone="error">{actionError}</Alert>}

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Active listings"
              value={stats ? `${stats.cars.active} / ${stats.cars.total}` : "—"}
              hint="Published vs total cars"
              icon="car"
              tone="accent"
              loading={loading && !stats}
            />
            <StatCard
              label="Pending requests"
              value={stats ? stats.bookings.pending : "—"}
              hint={stats?.bookings.pending ? "Waiting for your response" : "Nothing waiting"}
              icon="clock"
              tone={stats?.bookings.pending ? "warning" : "neutral"}
              loading={loading && !stats}
            />
            <StatCard
              label="Confirmed / upcoming"
              value={stats ? stats.bookings.confirmed : "—"}
              hint={stats ? `${stats.bookings.ongoing} ongoing right now` : ""}
              icon="calendar"
              tone="success"
              loading={loading && !stats}
            />
            <StatCard
              label="Net earnings"
              value={stats ? formatCurrency(stats.earnings.net) : "—"}
              hint={
                stats
                  ? `${formatCurrency(stats.earnings.monthNet)} this month${
                      stats.earnings.feePercent ? ` · ${stats.earnings.feePercent}% platform fee` : ""
                    }`
                  : ""
              }
              icon="wallet"
              tone="success"
              loading={loading && !stats}
            />
          </div>

          <div className="grid gap-6 xl:grid-cols-[1.35fr_1fr]">
            {/* Pending requests */}
            <section className="card p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl text-ink">Booking requests</h2>
                  <p className="mt-1 text-sm text-ink-500">
                    Approve or decline new requests so renters get an instant answer.
                  </p>
                </div>
                <Link to="/owner/bookings" className="text-sm font-semibold text-clay-600 hover:underline">
                  All bookings
                </Link>
              </div>

              {loading && !stats ? (
                <div className="mt-5 space-y-3">
                  {[1, 2, 3].map((n) => (
                    <Skeleton key={n} className="h-20 w-full" />
                  ))}
                </div>
              ) : pendingBookings.length === 0 ? (
                <div className="mt-5">
                  <EmptyState
                    icon="checkCircle"
                    title="No pending requests"
                    description="You’re all caught up. New booking requests will appear here and notify you in real time."
                    className="py-10"
                  />
                </div>
              ) : (
                <ul className="mt-5 space-y-3">
                  {pendingBookings.map((b) => (
                    <li
                      key={b.id}
                      className="flex flex-col gap-4 rounded-xl border border-cream-200 bg-cream-50 p-4 sm:flex-row sm:items-center"
                    >
                      <div className="h-16 w-24 shrink-0 overflow-hidden rounded-lg bg-cream-200">
                        {b.car_image ? (
                          <img src={getImageUrl(b.car_image)} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-ink-400">
                            <Icon name="car" className="h-5 w-5" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold text-ink">{b.car_name}</p>
                        <p className="mt-0.5 text-sm text-ink-500">
                          {b.customer_name} · {formatDateShort(b.start_date)} → {formatDateShort(b.end_date)}
                        </p>
                        <p className="mt-1 text-sm font-semibold text-ink">
                          {formatCurrency(b.total_price)}
                          <span className="ml-1 text-xs font-normal text-ink-400">
                            · {Number(b.distance)} km
                          </span>
                        </p>
                      </div>
                      <div className="flex shrink-0 gap-2">
                        <Button
                          size="sm"
                          variant="accent"
                          loading={busyId === b.id}
                          disabled={busyId !== null}
                          onClick={() => act(b.id, "approve")}
                        >
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busyId !== null}
                          onClick={() => act(b.id, "reject")}
                        >
                          Decline
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Earnings chart */}
            <section className="card p-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl text-ink">Earnings</h2>
                  <p className="mt-1 text-sm text-ink-500">Completed rentals, last 6 months.</p>
                </div>
                <Link to="/owner/earnings" className="text-sm font-semibold text-clay-600 hover:underline">
                  Details
                </Link>
              </div>

              {loading && !stats ? (
                <Skeleton className="mt-6 h-44 w-full" />
              ) : monthly.length === 0 ? (
                <p className="mt-8 rounded-xl border border-dashed border-cream-300 bg-cream-50 px-4 py-10 text-center text-sm text-ink-400">
                  No completed rentals yet. Earnings will appear here once bookings are completed.
                </p>
              ) : (
                <>
                  <p className="mt-4 font-display text-4xl text-ink">{formatCurrency(stats.earnings.gross)}</p>
                  <p className="text-xs text-ink-500">Total gross earnings from completed trips</p>
                  <div className="mt-6 flex h-44 items-end gap-3">
                    {monthly.map((m) => (
                      <div key={m.month} className="flex flex-1 flex-col items-center gap-2">
                        <span className="text-[10px] font-semibold text-ink-500">
                          {Number(m.gross) > 0 ? formatCurrency(m.gross) : ""}
                        </span>
                        <div className="flex h-28 w-full items-end rounded-t-lg bg-cream-100">
                          <div
                            className="w-full rounded-t-lg bg-gradient-to-t from-clay-600 to-clay-400 transition-all"
                            style={{ height: `${Math.max(4, (Number(m.gross) / maxMonthly) * 100)}%` }}
                            title={`${monthLabel(m.month)}: ${formatCurrency(m.gross)}`}
                          />
                        </div>
                        <span className="text-[11px] text-ink-400">{monthLabel(m.month)}</span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </section>
          </div>

          <div className="grid gap-6 xl:grid-cols-[1.35fr_1fr]">
            {/* Recent bookings */}
            <section className="card p-6">
              <h2 className="font-display text-xl text-ink">Recent bookings</h2>
              {loading && !stats ? (
                <div className="mt-5 space-y-3">
                  {[1, 2, 3].map((n) => (
                    <Skeleton key={n} className="h-14 w-full" />
                  ))}
                </div>
              ) : (stats?.recentBookings || []).length === 0 ? (
                <p className="mt-5 text-sm text-ink-400">No bookings yet.</p>
              ) : (
                <ul className="mt-4 divide-y divide-cream-200">
                  {stats.recentBookings.map((b) => {
                    const meta = statusMeta(b.status);
                    return (
                      <li key={b.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-ink">
                            {b.customer_name} · {b.car_name}
                          </p>
                          <p className="mt-0.5 text-xs text-ink-500">
                            {formatDate(b.start_date)} → {formatDate(b.end_date)} · {formatCurrency(b.total_price)}
                          </p>
                        </div>
                        <Badge tone={meta.tone}>{meta.label}</Badge>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            {/* Booking status + notifications */}
            <div className="space-y-6">
              <section className="card p-6">
                <h2 className="font-display text-xl text-ink">Booking mix</h2>
                {stats && stats.bookings.total > 0 ? (
                  <>
                    <div className="mt-4 flex h-3 w-full overflow-hidden rounded-full bg-cream-200">
                      {statusSummary
                        .filter((s) => s.count > 0)
                        .map((s) => (
                          <div
                            key={s.status}
                            className={statusTone[s.status] || "bg-ink-300"}
                            style={{ width: `${(s.count / totalStatus) * 100}%` }}
                            title={`${s.status}: ${s.count}`}
                          />
                        ))}
                    </div>
                    <ul className="mt-4 grid grid-cols-2 gap-2.5 text-sm">
                      {statusSummary.map((s) => (
                        <li key={s.status} className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-2 text-ink-500">
                            <span className={`h-2.5 w-2.5 rounded-full ${statusTone[s.status] || "bg-ink-300"}`} />
                            {statusMeta(s.status).label}
                          </span>
                          <span className="font-semibold text-ink">{s.count}</span>
                        </li>
                      ))}
                    </ul>
                  </>
                ) : (
                  <p className="mt-4 text-sm text-ink-400">No booking data yet.</p>
                )}
              </section>

              <section className="card p-6">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-xl text-ink">Latest activity</h2>
                  <Link to="/owner/notifications" className="text-sm font-semibold text-clay-600 hover:underline">
                    View all
                  </Link>
                </div>
                {(stats?.recentNotifications || []).length === 0 ? (
                  <p className="mt-4 text-sm text-ink-400">No notifications yet.</p>
                ) : (
                  <ul className="mt-3 space-y-3">
                    {stats.recentNotifications.map((n) => (
                      <li key={n.id} className="flex items-start gap-2.5 text-sm">
                        <span
                          className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                            n.is_read ? "bg-cream-400" : "bg-clay-500"
                          }`}
                        />
                        <div className="min-w-0">
                          <p className="text-ink-700">{n.message}</p>
                          <p className="text-xs text-ink-400">{timeAgo(n.created_at)}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
