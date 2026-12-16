import React, { useCallback, useEffect, useState } from "react";
import API, { getErrorMessage } from "../../api/axios";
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
import { formatCurrency, formatDate, monthLabel, statusMeta } from "../../lib/format";

export default function Earnings() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await API.get("/bookings/owner/earnings");
      setData(res.data);
    } catch (err) {
      setError(getErrorMessage(err, "Could not load earnings"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const byMonth = data?.byMonth || [];
  const maxMonth = Math.max(1, ...byMonth.map((m) => Number(m.gross) || 0));
  const fee = Number(data?.feePercent) || 0;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Finance"
        title="Earnings"
        description="Gross and net income from your completed rentals."
        actions={
          <Button variant="outline" icon="refresh" onClick={load} loading={loading && Boolean(data)}>
            Refresh
          </Button>
        }
      />

      {error && !data ? (
        <ErrorState message={error} onRetry={load} />
      ) : (
        <>
          {error && <Alert tone="error">{error}</Alert>}

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Total gross"
              value={data ? formatCurrency(data.totalGross) : "—"}
              hint="Completed rentals, all time"
              icon="wallet"
              tone="accent"
              loading={loading && !data}
            />
            <StatCard
              label="Total net"
              value={data ? formatCurrency(data.totalNet) : "—"}
              hint={fee > 0 ? `After ${fee}% platform fee` : "No platform fee applied"}
              icon="trendingUp"
              tone="success"
              loading={loading && !data}
            />
            <StatCard
              label="This month"
              value={data ? formatCurrency(data.monthNet) : "—"}
              hint={data && fee > 0 ? `${formatCurrency(data.monthGross)} gross` : "Completed this month"}
              icon="calendar"
              tone="info"
              loading={loading && !data}
            />
            <StatCard
              label="Completed trips"
              value={data ? data.completedCount : "—"}
              hint={data ? `${data.upcomingCount} upcoming confirmed` : ""}
              icon="checkCircle"
              tone="neutral"
              loading={loading && !data}
            />
          </div>

          <section className="card p-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="font-display text-xl text-ink">Monthly earnings</h2>
                <p className="mt-1 text-sm text-ink-500">
                  Completed rentals over the last 12 months. Bars show gross earnings.
                </p>
              </div>
              {fee > 0 && (
                <span className="chip">
                  Platform fee: {fee}% · Net is {100 - fee}% of gross
                </span>
              )}
            </div>

            {loading && !data ? (
              <Skeleton className="mt-6 h-56 w-full" />
            ) : byMonth.length === 0 ? (
              <div className="mt-6">
                <EmptyState
                  icon="wallet"
                  title="No completed rentals yet"
                  description="Once you mark a confirmed booking as completed, its earnings will appear here."
                />
              </div>
            ) : (
              <div className="mt-8 overflow-x-auto pb-2 scroll-thin">
                <div className="flex h-64 min-w-[560px] items-end gap-4">
                  {byMonth.map((m) => (
                    <div key={m.month} className="flex flex-1 flex-col items-center gap-2">
                      <span className="text-[11px] font-semibold text-ink-500">
                        {Number(m.gross) > 0 ? formatCurrency(m.gross) : ""}
                      </span>
                      <div className="relative flex h-40 w-full items-end rounded-t-xl bg-cream-100">
                        <div
                          className="w-full rounded-t-xl bg-gradient-to-t from-clay-600 to-clay-400 transition-all"
                          style={{ height: `${Math.max(5, (Number(m.gross) / maxMonth) * 100)}%` }}
                          title={`${monthLabel(m.month)} — Gross ${formatCurrency(m.gross)} · Net ${formatCurrency(
                            m.net
                          )} · ${m.bookings} booking(s)`}
                        />
                      </div>
                      <span className="text-xs font-medium text-ink-600">{monthLabel(m.month)}</span>
                      <span className="text-[11px] text-ink-400">
                        {m.bookings} {m.bookings === 1 ? "trip" : "trips"}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          <section className="card overflow-hidden">
            <div className="border-b border-cream-200 px-6 py-5">
              <h2 className="font-display text-xl text-ink">Booking history</h2>
              <p className="mt-1 text-sm text-ink-500">
                Completed, cancelled and declined bookings — the most recent 100.
              </p>
            </div>

            {loading && !data ? (
              <div className="space-y-3 p-6">
                {[1, 2, 3].map((n) => (
                  <Skeleton key={n} className="h-12 w-full" />
                ))}
              </div>
            ) : (data?.bookings || []).length === 0 ? (
              <p className="px-6 py-10 text-center text-sm text-ink-400">No booking history yet.</p>
            ) : (
              <div className="overflow-x-auto scroll-thin">
                <table className="w-full min-w-[680px] text-left text-sm">
                  <thead className="bg-cream-50 text-xs uppercase tracking-wider text-ink-400">
                    <tr>
                      <th className="px-6 py-3 font-semibold">Car</th>
                      <th className="px-6 py-3 font-semibold">Customer</th>
                      <th className="px-6 py-3 font-semibold">Period</th>
                      <th className="px-6 py-3 font-semibold">Distance</th>
                      <th className="px-6 py-3 font-semibold">Amount</th>
                      <th className="px-6 py-3 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-cream-200">
                    {data.bookings.map((b) => {
                      const meta = statusMeta(b.status);
                      return (
                        <tr key={b.id} className="hover:bg-cream-50/70">
                          <td className="px-6 py-3.5 font-medium text-ink">{b.car_name}</td>
                          <td className="px-6 py-3.5 text-ink-600">{b.customer_name}</td>
                          <td className="px-6 py-3.5 text-ink-500">
                            {formatDate(b.start_date)} → {formatDate(b.end_date)}
                          </td>
                          <td className="px-6 py-3.5 text-ink-500">{Number(b.distance)} km</td>
                          <td className="px-6 py-3.5 font-semibold text-ink">
                            {formatCurrency(b.total_price)}
                          </td>
                          <td className="px-6 py-3.5">
                            <Badge tone={meta.tone}>{meta.label}</Badge>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <p className="text-xs leading-5 text-ink-400">
            Earnings are calculated from real completed bookings. Only completed bookings count toward
            income; pending, confirmed, cancelled and declined bookings are excluded.
          </p>
        </>
      )}
    </div>
  );
}
