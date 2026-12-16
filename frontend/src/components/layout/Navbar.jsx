import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import API from "../../api/axios";
import { useAuth } from "../../context/AuthContext";
import { Icon } from "../icons";
import { Avatar } from "../ui";
import { cn, timeAgo } from "../../lib/format";

const linkClass = ({ isActive }) =>
  cn(
    "rounded-lg px-3 py-2 text-sm font-medium transition",
    isActive ? "text-ink" : "text-ink-500 hover:text-ink"
  );

function Navbar() {
  const { user, token, isAuthenticated, isOwner, logout, socket } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [unreadMsg, setUnreadMsg] = useState(0);

  const bellRef = useRef(null);
  const menuRef = useRef(null);

  const dashboardPath = isOwner ? "/owner" : "/dashboard";

  const refreshCounts = useCallback(async () => {
    if (!token) return;
    try {
      const [n, m] = await Promise.all([
        API.get("/notifications/unread-count"),
        API.get("/chat/unread-count"),
      ]);
      setUnread(n.data.count || 0);
      setUnreadMsg(m.data.count || 0);
    } catch (_e) {
      /* silent */
    }
  }, [token]);

  const loadPreview = useCallback(async () => {
    if (!token) return;
    try {
      const res = await API.get("/notifications", { params: { limit: 8 } });
      setItems(Array.isArray(res.data) ? res.data : []);
    } catch (_e) {
      /* silent */
    }
  }, [token]);

  useEffect(() => {
    if (token) {
      refreshCounts();
      loadPreview();
    } else {
      setItems([]);
      setUnread(0);
      setUnreadMsg(0);
    }
  }, [token, refreshCounts, loadPreview]);

  // Refresh unread counts when navigating (e.g. after reading a thread).
  useEffect(() => {
    if (token) refreshCounts();
  }, [location.pathname, token, refreshCounts]);

  // Live socket updates.
  useEffect(() => {
    if (!socket) return undefined;
    const onNotification = (n) => {
      if (!n) return;
      setItems((prev) => [n, ...prev.filter((x) => x.id !== n.id)].slice(0, 8));
      if (!n.is_read) setUnread((u) => u + 1);
    };
    const onMessage = () => setUnreadMsg((u) => u + 1);
    socket.on("notification", onNotification);
    socket.on("new-message", onMessage);
    return () => {
      socket.off("notification", onNotification);
      socket.off("new-message", onMessage);
    };
  }, [socket]);

  // Close popovers on outside click / Escape.
  useEffect(() => {
    const onClick = (e) => {
      if (bellRef.current && !bellRef.current.contains(e.target)) setBellOpen(false);
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
    };
    const onKey = (e) => {
      if (e.key === "Escape") {
        setBellOpen(false);
        setMenuOpen(false);
        setMobileOpen(false);
      }
    };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    setBellOpen(false);
    setMenuOpen(false);
  }, [location.pathname]);

  const openBell = async () => {
    const next = !bellOpen;
    setBellOpen(next);
    setMenuOpen(false);
    if (next) await loadPreview();
  };

  const openNotification = async (n) => {
    setBellOpen(false);
    if (!n.is_read) {
      try {
        await API.put(`/notifications/${n.id}/read`);
        setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, is_read: true } : x)));
        setUnread((u) => Math.max(0, u - 1));
      } catch (_e) {
        /* ignore */
      }
    }
    if (n.link) navigate(n.link);
    else if (isOwner) navigate("/owner/notifications");
    else navigate("/dashboard/notifications");
  };

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  const messagesPath = isOwner ? "/owner/messages" : "/dashboard/messages";

  return (
    <header className="sticky top-0 z-40 border-b border-cream-300/80 bg-cream-100/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-8">
          <Link to="/" className="font-display text-2xl text-ink" aria-label="LeaseYourCar home">
            LeaseYourCar<span className="text-clay-500">.</span>
          </Link>
          <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
            <NavLink to="/" end className={linkClass}>
              Home
            </NavLink>
            <NavLink to="/cars" className={linkClass}>
              Browse cars
            </NavLink>
            {isAuthenticated && (
              <NavLink to={dashboardPath} className={linkClass}>
                Dashboard
              </NavLink>
            )}
          </nav>
        </div>

        <div className="hidden items-center gap-2 md:flex">
          {isAuthenticated ? (
            <>
              <Link
                to={messagesPath}
                className="relative rounded-full p-2.5 text-ink-500 transition hover:bg-cream-200 hover:text-ink"
                aria-label="Messages"
                title="Messages"
              >
                <Icon name="message" className="h-5 w-5" />
                {unreadMsg > 0 && (
                  <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-clay-500 px-1 text-[10px] font-bold text-white">
                    {unreadMsg > 9 ? "9+" : unreadMsg}
                  </span>
                )}
              </Link>

              <div className="relative" ref={bellRef}>
                <button
                  type="button"
                  onClick={openBell}
                  className="relative rounded-full p-2.5 text-ink-500 transition hover:bg-cream-200 hover:text-ink"
                  aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}
                  aria-expanded={bellOpen}
                  title="Notifications"
                >
                  <Icon name="bell" className="h-5 w-5" />
                  {unread > 0 && (
                    <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-clay-500 px-1 text-[10px] font-bold text-white">
                      {unread > 9 ? "9+" : unread}
                    </span>
                  )}
                </button>

                {bellOpen && (
                  <div className="absolute right-0 mt-2 w-[22rem] max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-cream-300 bg-white shadow-lift">
                    <div className="flex items-center justify-between border-b border-cream-300 px-4 py-3">
                      <p className="font-semibold text-ink">Notifications</p>
                      <Link
                        to={isOwner ? "/owner/notifications" : "/dashboard/notifications"}
                        className="text-xs font-semibold text-clay-600 hover:underline"
                        onClick={() => setBellOpen(false)}
                      >
                        View all
                      </Link>
                    </div>
                    <div className="max-h-80 overflow-y-auto scroll-thin">
                      {items.length === 0 ? (
                        <p className="px-4 py-8 text-center text-sm text-ink-400">No notifications yet.</p>
                      ) : (
                        items.map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => openNotification(n)}
                            className={cn(
                              "flex w-full items-start gap-3 border-b border-cream-200 px-4 py-3 text-left transition last:border-0 hover:bg-cream-50",
                              !n.is_read && "bg-clay-50/60"
                            )}
                          >
                            <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", n.is_read ? "bg-transparent" : "bg-clay-500")} />
                            <span className="min-w-0 flex-1">
                              <span className="block text-sm text-ink-700">{n.message}</span>
                              <span className="mt-0.5 block text-xs text-ink-400">{timeAgo(n.created_at)}</span>
                            </span>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="relative ml-1" ref={menuRef}>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen((v) => !v);
                    setBellOpen(false);
                  }}
                  className="flex items-center gap-2 rounded-full p-1 pr-2 transition hover:bg-cream-200"
                  aria-expanded={menuOpen}
                  aria-label="Account menu"
                >
                  <Avatar name={user?.name} size="sm" />
                  <Icon name="chevronDown" className="h-4 w-4 text-ink-500" />
                </button>
                {menuOpen && (
                  <div className="absolute right-0 mt-2 w-56 overflow-hidden rounded-2xl border border-cream-300 bg-white py-1.5 shadow-lift">
                    <div className="border-b border-cream-200 px-4 py-2.5">
                      <p className="truncate text-sm font-semibold text-ink">{user?.name}</p>
                      <p className="truncate text-xs capitalize text-ink-400">{user?.role}</p>
                    </div>
                    <Link to={dashboardPath} className="flex items-center gap-2 px-4 py-2.5 text-sm text-ink-700 hover:bg-cream-50">
                      <Icon name="grid" className="h-4 w-4" /> Dashboard
                    </Link>
                    <Link
                      to={isOwner ? "/owner/profile" : "/dashboard/profile"}
                      className="flex items-center gap-2 px-4 py-2.5 text-sm text-ink-700 hover:bg-cream-50"
                    >
                      <Icon name="settings" className="h-4 w-4" /> Profile & settings
                    </Link>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm text-brick hover:bg-brick/5"
                    >
                      <Icon name="logOut" className="h-4 w-4" /> Sign out
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              <Link to="/login" className="btn-ghost">
                Sign in
              </Link>
              <Link to="/register" className="btn-primary">
                Get started
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          className="rounded-lg p-2 text-ink transition hover:bg-cream-200 md:hidden"
          onClick={() => setMobileOpen((v) => !v)}
          aria-label={mobileOpen ? "Close menu" : "Open menu"}
          aria-expanded={mobileOpen}
        >
          <Icon name={mobileOpen ? "x" : "menu"} className="h-6 w-6" />
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-cream-300 bg-cream-50 px-4 py-4 md:hidden">
          <nav className="space-y-1" aria-label="Mobile">
            <NavLink to="/" end className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-ink-700 hover:bg-cream-200">
              <Icon name="home" className="h-4 w-4" /> Home
            </NavLink>
            <NavLink to="/cars" className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-ink-700 hover:bg-cream-200">
              <Icon name="car" className="h-4 w-4" /> Browse cars
            </NavLink>
            {isAuthenticated ? (
              <>
                <Link to={dashboardPath} className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-ink-700 hover:bg-cream-200">
                  <Icon name="grid" className="h-4 w-4" /> Dashboard
                </Link>
                <Link to={messagesPath} className="flex items-center justify-between rounded-xl px-3 py-3 text-sm font-medium text-ink-700 hover:bg-cream-200">
                  <span className="flex items-center gap-3">
                    <Icon name="message" className="h-4 w-4" /> Messages
                  </span>
                  {unreadMsg > 0 && <span className="badge bg-clay-500 text-white">{unreadMsg}</span>}
                </Link>
                <Link
                  to={isOwner ? "/owner/notifications" : "/dashboard/notifications"}
                  className="flex items-center justify-between rounded-xl px-3 py-3 text-sm font-medium text-ink-700 hover:bg-cream-200"
                >
                  <span className="flex items-center gap-3">
                    <Icon name="bell" className="h-4 w-4" /> Notifications
                  </span>
                  {unread > 0 && <span className="badge bg-clay-500 text-white">{unread}</span>}
                </Link>
                <Link
                  to={isOwner ? "/owner/profile" : "/dashboard/profile"}
                  className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-ink-700 hover:bg-cream-200"
                >
                  <Icon name="user" className="h-4 w-4" /> Profile
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="mt-2 flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-semibold text-brick hover:bg-brick/5"
                >
                  <Icon name="logOut" className="h-4 w-4" /> Sign out
                </button>
              </>
            ) : (
              <div className="mt-3 grid grid-cols-2 gap-3">
                <Link to="/login" className="btn-outline">
                  Sign in
                </Link>
                <Link to="/register" className="btn-primary">
                  Get started
                </Link>
              </div>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}

export default Navbar;
