import React from "react";
import { NavLink, Outlet } from "react-router-dom";
import { cn } from "../../lib/format";
import { Icon } from "../icons";
import { useAuth } from "../../context/AuthContext";
import { Avatar } from "../ui";

/**
 * Shared shell for the owner and customer dashboards.
 * Sidebar on desktop, horizontally scrollable tabs on smaller screens.
 * Each page renders its own PageHeader inside the outlet.
 */
export default function DashboardLayout({ items, workspace }) {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-cream-100">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col gap-3 rounded-2xl border border-cream-300 bg-white px-5 py-4 shadow-card sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-clay-100 text-clay-600">
              <Icon name={workspace === "owner" ? "car" : "user"} className="h-5 w-5" />
            </span>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-clay-500">
                {workspace === "owner" ? "Owner workspace" : "My account"}
              </p>
              <p className="font-display text-xl text-ink">
                {workspace === "owner" ? "Manage your fleet & bookings" : "Your rentals at a glance"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <Avatar name={user?.name} size="sm" />
            <div className="leading-tight">
              <p className="text-sm font-semibold text-ink">{user?.name}</p>
              <p className="text-xs capitalize text-ink-400">{user?.role}</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-8 sm:gap-10 lg:grid-cols-[240px_minmax(0,1fr)]">
          <aside className="min-w-0 lg:sticky lg:top-24 lg:self-start">
            <nav
              className="flex gap-1.5 overflow-x-auto rounded-2xl border border-cream-300 bg-white p-2 scroll-thin lg:flex-col lg:overflow-visible"
              aria-label="Dashboard sections"
            >
              {items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    cn(
                      "flex shrink-0 items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition",
                      isActive
                        ? "bg-ink text-cream-50"
                        : "text-ink-500 hover:bg-cream-100 hover:text-ink"
                    )
                  }
                >
                  <Icon name={item.icon} className="h-4 w-4" />
                  <span className="whitespace-nowrap">{item.label}</span>
                </NavLink>
              ))}
            </nav>
          </aside>

          <main className="min-w-0 animate-fade-up">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
}
