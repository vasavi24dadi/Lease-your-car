import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import API, { getErrorMessage, getImageUrl } from "../api/axios";
import { useAuth } from "../context/AuthContext";
import { Alert, Avatar, Button, EmptyState, Input, Skeleton } from "./ui";
import { Icon } from "./icons";
import { cn, formatCurrency, formatDate, statusMeta } from "../lib/format";

/**
 * Shared inbox used by both the owner and customer dashboards.
 * Threads are derived from real bookings so a conversation can be started
 * even before the first message is sent.
 */
export default function MessagesPage({ role = "customer" }) {
  const { user, socket } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const isOwner = role === "owner";

  const [threads, setThreads] = useState([]);
  const [loadingThreads, setLoadingThreads] = useState(true);
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  const activeIdRef = useRef(null);
  const endRef = useRef(null);

  const loadThreads = useCallback(async () => {
    try {
      const [bookingsRes, convRes] = await Promise.all([
        API.get(isOwner ? "/bookings/owner" : "/bookings"),
        API.get("/chat/user/conversations"),
      ]);
      const convMap = new Map(
        (Array.isArray(convRes.data) ? convRes.data : []).map((c) => [c.booking_id, c])
      );

      const list = (Array.isArray(bookingsRes.data) ? bookingsRes.data : [])
        .map((b) => {
          const conv = convMap.get(b.id);
          return {
            booking_id: b.id,
            other_user_id: Number(isOwner ? b.user_id : b.owner_id),
            other_user_name:
              (isOwner ? b.customer_name : b.owner_name) ||
              conv?.other_user_name ||
              "Member",
            other_phone: isOwner ? b.customer_phone : b.owner_phone,
            car_name: b.car_name,
            car_image: b.car_image,
            status: b.status,
            start_date: b.start_date,
            end_date: b.end_date,
            total_price: b.total_price,
            last_message: conv?.last_message || "",
            last_at: conv?.created_at || b.created_at,
            unread_count: conv?.unread_count || 0,
          };
        })
        .sort((a, b) => new Date(b.last_at) - new Date(a.last_at));

      setThreads(list);
    } catch (err) {
      setError(getErrorMessage(err, "Could not load conversations"));
    } finally {
      setLoadingThreads(false);
    }
  }, [isOwner]);

  useEffect(() => {
    loadThreads();
  }, [loadThreads]);

  useEffect(() => {
    activeIdRef.current = activeId;
  }, [activeId]);

  const openThread = useCallback(
    async (id) => {
      if (!id) return;
      setActiveId(id);
      activeIdRef.current = id;
      setSearchParams({ booking: String(id) }, { replace: true });
      setLoadingMessages(true);
      setError("");
      try {
        const res = await API.get(`/chat/${id}`);
        setMessages(Array.isArray(res.data) ? res.data : []);
        API.put(`/chat/${id}/read`).catch(() => {});
        setThreads((prev) =>
          prev.map((t) => (t.booking_id === id ? { ...t, unread_count: 0 } : t))
        );
      } catch (err) {
        setError(getErrorMessage(err, "Could not load this conversation"));
        setMessages([]);
      } finally {
        setLoadingMessages(false);
      }
    },
    [setSearchParams]
  );

  // Honour ?booking=ID deep links (e.g. "Message customer" from a booking).
  useEffect(() => {
    const q = Number(searchParams.get("booking") || 0);
    if (q && threads.some((t) => t.booking_id === q) && activeIdRef.current !== q) {
      openThread(q);
    }
  }, [threads, searchParams, openThread]);

  // Realtime incoming messages.
  useEffect(() => {
    if (!socket) return undefined;
    const onMessage = (msg) => {
      if (!msg) return;
      if (Number(msg.booking_id) === Number(activeIdRef.current)) {
        setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
        API.put(`/chat/${msg.booking_id}/read`).catch(() => {});
      }
      loadThreads();
    };
    socket.on("new-message", onMessage);
    return () => socket.off("new-message", onMessage);
  }, [socket, loadThreads]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages]);

  const active = threads.find((t) => t.booking_id === activeId) || null;

  const send = async (e) => {
    e?.preventDefault();
    if (!active || !text.trim() || sending) return;
    setSending(true);
    setError("");
    try {
      const res = await API.post("/chat/send", {
        booking_id: active.booking_id,
        receiver_id: active.other_user_id,
        message: text.trim(),
      });
      const saved = res.data.data;
      setMessages((prev) =>
        prev.some((m) => m.id === saved.id) ? prev : [...prev, { ...saved, sender_name: user.name }]
      );
      setThreads((prev) =>
        prev.map((t) =>
          t.booking_id === active.booking_id
            ? { ...t, last_message: saved.message_text, last_at: saved.created_at }
            : t
        )
      );
      setText("");
    } catch (err) {
      setError(getErrorMessage(err, "Your message could not be sent"));
    } finally {
      setSending(false);
    }
  };

  const filteredThreads = threads.filter((t) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      String(t.other_user_name || "").toLowerCase().includes(q) ||
      String(t.car_name || "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-5">
      {error && <Alert tone="error">{error}</Alert>}

      <div className="card grid min-h-[560px] overflow-hidden lg:grid-cols-[320px_minmax(0,1fr)]">
        {/* Thread list */}
        <aside className="flex max-h-[560px] flex-col border-b border-cream-300 lg:max-h-[680px] lg:border-b-0 lg:border-r">
          <div className="border-b border-cream-200 p-4">
            <label htmlFor="thread-search" className="sr-only">
              Search conversations
            </label>
            <Input
              id="thread-search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name or car…"
              className="py-2.5"
            />
          </div>

          <div className="flex-1 overflow-y-auto scroll-thin">
            {loadingThreads ? (
              <div className="space-y-3 p-4">
                {[1, 2, 3].map((n) => (
                  <Skeleton key={n} className="h-16 w-full" />
                ))}
              </div>
            ) : filteredThreads.length === 0 ? (
              <p className="px-4 py-10 text-center text-sm text-ink-400">
                {threads.length === 0 ? "No bookings to chat about yet." : "No conversations match your search."}
              </p>
            ) : (
              filteredThreads.map((t) => {
                const meta = statusMeta(t.status);
                const isActive = t.booking_id === activeId;
                return (
                  <button
                    key={t.booking_id}
                    type="button"
                    onClick={() => openThread(t.booking_id)}
                    className={cn(
                      "flex w-full items-start gap-3 border-b border-cream-200 px-4 py-3.5 text-left transition last:border-0",
                      isActive ? "bg-clay-50" : "hover:bg-cream-50"
                    )}
                  >
                    <Avatar name={t.other_user_name} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-semibold text-ink">{t.other_user_name}</span>
                        {t.unread_count > 0 && (
                          <span className="badge bg-clay-500 text-white">{t.unread_count}</span>
                        )}
                      </span>
                      <span className="mt-0.5 block truncate text-xs text-ink-500">{t.car_name}</span>
                      <span className="mt-1 flex items-center gap-2 text-[11px] text-ink-400">
                        <span>{meta.label}</span>
                        <span>·</span>
                        <span className="truncate">
                          {t.last_message || `${formatDate(t.start_date)} → ${formatDate(t.end_date)}`}
                        </span>
                      </span>
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Conversation */}
        <section className="flex max-h-[680px] min-h-[420px] flex-col">
          {!active ? (
            <div className="flex flex-1 items-center justify-center p-8">
              <EmptyState
                icon="message"
                title="Select a conversation"
                description="Choose a booking on the left to view messages and talk directly with the other party."
                className="w-full max-w-md border-0 bg-transparent"
              />
            </div>
          ) : (
            <>
              <header className="flex flex-wrap items-center justify-between gap-3 border-b border-cream-300 px-5 py-4">
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar name={active.other_user_name} />
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-ink">{active.other_user_name}</p>
                    <p className="truncate text-xs text-ink-500">
                      {active.car_name} · {formatDate(active.start_date)} → {formatDate(active.end_date)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {active.other_phone && (
                    <span className="chip">
                      <Icon name="phone" className="h-3.5 w-3.5" /> {active.other_phone}
                    </span>
                  )}
                  <span className="chip">{formatCurrency(active.total_price)}</span>
                </div>
              </header>

              <div className="flex-1 space-y-3 overflow-y-auto bg-cream-50 p-5 scroll-thin">
                {loadingMessages ? (
                  <div className="space-y-3">
                    <Skeleton className="h-14 w-2/3" />
                    <Skeleton className="ml-auto h-14 w-1/2" />
                  </div>
                ) : messages.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center py-10 text-center">
                    <img
                      src={getImageUrl(active.car_image)}
                      alt=""
                      className="mb-4 hidden h-24 w-36 rounded-xl object-cover sm:block"
                      onError={(e) => {
                        e.currentTarget.style.display = "none";
                      }}
                    />
                    <p className="font-display text-lg text-ink">Start the conversation</p>
                    <p className="mt-1 max-w-sm text-sm text-ink-500">
                      Ask about pickup details, availability or anything else about the {active.car_name}.
                    </p>
                  </div>
                ) : (
                  messages.map((m) => {
                    const mine = Number(m.sender_id) === Number(user?.id);
                    return (
                      <div key={m.id} className={cn("flex", mine ? "justify-end" : "justify-start")}>
                        <div
                          className={cn(
                            "max-w-[80%] rounded-2xl px-4 py-2.5 text-sm shadow-sm",
                            mine
                              ? "rounded-br-md bg-ink text-cream-50"
                              : "rounded-bl-md border border-cream-300 bg-white text-ink"
                          )}
                        >
                          <p className="text-[11px] font-semibold opacity-70">
                            {mine ? "You" : m.sender_name || active.other_user_name}
                          </p>
                          <p className="mt-0.5 whitespace-pre-wrap break-words">{m.message_text}</p>
                          <p className="mt-1 text-[10px] opacity-60">
                            {new Date(m.created_at).toLocaleString([], {
                              day: "numeric",
                              month: "short",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={endRef} />
              </div>

              <form onSubmit={send} className="flex items-end gap-2 border-t border-cream-300 bg-white p-4">
                <label htmlFor="message-input" className="sr-only">
                  Type your message
                </label>
                <textarea
                  id="message-input"
                  rows={1}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      send();
                    }
                  }}
                  placeholder={`Message ${active.other_user_name}…`}
                  className="input max-h-28 flex-1 resize-none py-3"
                  maxLength={2000}
                />
                <Button type="submit" variant="accent" loading={sending} disabled={!text.trim()} icon="send">
                  Send
                </Button>
              </form>
            </>
          )}
        </section>
      </div>

      <p className="text-center text-xs text-ink-400">
        Messages are tied to a booking. Need to manage one?{" "}
        <Link to={isOwner ? "/owner/bookings" : "/dashboard/bookings"} className="font-semibold text-clay-600 hover:underline">
          View bookings
        </Link>
      </p>
    </div>
  );
}
