import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import API, { getErrorMessage } from "../api/axios";
import { useAuth } from "../context/AuthContext";
import { Alert, Button, EmptyState, ErrorState, PageHeader, Skeleton, Tabs } from "./ui";
import { Icon } from "./icons";
import { cn, timeAgo } from "../lib/format";

const TYPE_ICON = {
  booking: "calendar",
  message: "message",
  account: "shield",
  general: "bell",
};

export default function NotificationsPage({ role = "customer" }) {
  const { socket, isOwner } = useAuth();
  const navigate = useNavigate();
  const base = (isOwner || role === "owner") ? "/owner" : "/dashboard";

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("all");
  const [marking, setMarking] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await API.get("/notifications", { params: { limit: 100 } });
      setItems(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setError(getErrorMessage(err, "Could not load notifications"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!socket) return undefined;
    const onNotification = (n) => {
      if (!n) return;
      setItems((prev) => [n, ...prev.filter((x) => x.id !== n.id)]);
    };
    socket.on("notification", onNotification);
    return () => socket.off("notification", onNotification);
  }, [socket]);

  const unread = items.filter((n) => !n.is_read);
  const visible = tab === "unread" ? unread : items;

  const open = async (n) => {
    if (!n.is_read) {
      try {
        await API.put(`/notifications/${n.id}/read`);
        setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, is_read: true } : x)));
      } catch (_e) {
        /* keep navigation working even if the update fails */
      }
    }
    if (n.link) navigate(n.link);
  };

  const markAll = async () => {
    setMarking(true);
    setError("");
    try {
      await API.put("/notifications/read-all");
      setItems((prev) => prev.map((x) => ({ ...x, is_read: true })));
    } catch (err) {
      setError(getErrorMessage(err, "Could not mark notifications as read"));
    } finally {
      setMarking(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Inbox"
        title="Notifications"
        description="Booking updates, messages and account activity in one place."
        actions={
          <Button
            variant="outline"
            size="sm"
            icon="checkCircle"
            onClick={markAll}
            loading={marking}
            disabled={unread.length === 0}
          >
            Mark all as read
          </Button>
        }
      />

      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { key: "all", label: "All", count: items.length },
          { key: "unread", label: "Unread", count: unread.length },
        ]}
        className="w-fit"
      />

      {error && <Alert tone="error">{error}</Alert>}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((n) => (
            <Skeleton key={n} className="h-20 w-full" />
          ))}
        </div>
      ) : error && items.length === 0 ? (
        <ErrorState message={error} onRetry={load} />
      ) : visible.length === 0 ? (
        <EmptyState
          icon="bell"
          title={tab === "unread" ? "You’re all caught up" : "No notifications yet"}
          description={
            tab === "unread"
              ? "There are no unread notifications right now."
              : "When there is a booking request, approval or message, you’ll see it here."
          }
        />
      ) : (
        <ul className="card divide-y divide-cream-200 overflow-hidden">
          {visible.map((n) => (
            <li key={n.id}>
              <button
                type="button"
                onClick={() => open(n)}
                className={cn(
                  "flex w-full items-start gap-4 px-5 py-4 text-left transition hover:bg-cream-50",
                  !n.is_read && "bg-clay-50/50"
                )}
              >
                <span
                  className={cn(
                    "mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                    n.is_read ? "bg-cream-200 text-ink-500" : "bg-clay-100 text-clay-600"
                  )}
                >
                  <Icon name={TYPE_ICON[n.type] || "bell"} className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm leading-6 text-ink-700">{n.message}</span>
                  <span className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ink-400">
                    <span>{timeAgo(n.created_at)}</span>
                    {n.type && <span className="capitalize">· {n.type}</span>}
                    {n.link && <span className="font-semibold text-clay-600">· Open</span>}
                  </span>
                </span>
                {!n.is_read && (
                  <span className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-clay-500" aria-label="Unread" />
                )}
              </button>
            </li>
          ))}
        </ul>
      )}

      <p className="text-center text-xs text-ink-400">
        Marked notifications are still kept here for your records ·{" "}
        <button
          type="button"
          className="font-semibold text-clay-600 hover:underline"
          onClick={() => navigate(base)}
        >
          Back to dashboard
        </button>
      </p>
    </div>
  );
}
