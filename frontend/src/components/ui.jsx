import React, { useEffect } from "react";
import { cn, initials } from "../lib/format";
import { Icon } from "./icons";

/* ------------------------------------------------------------------ */
/* Buttons                                                             */
/* ------------------------------------------------------------------ */
const BTN = {
  primary: "btn-primary",
  accent: "btn-accent",
  outline: "btn-outline",
  ghost: "btn-ghost",
  danger: "btn-danger",
};

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  icon,
  className,
  children,
  disabled,
  ...rest
}) {
  return (
    <button
      type={rest.type || "button"}
      disabled={disabled || loading}
      className={cn(BTN[variant] || BTN.primary, size === "sm" && "btn-sm", className)}
      {...rest}
    >
      {loading ? (
        <Spinner className="h-4 w-4" />
      ) : icon ? (
        <Icon name={icon} className={size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4"} />
      ) : null}
      {children}
    </button>
  );
}

export function Spinner({ className = "h-5 w-5" }) {
  return (
    <svg className={cn("animate-spin", className)} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeOpacity="0.2" strokeWidth="4" />
      <path d="M22 12a10 10 0 0 0-10-10" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Form primitives                                                     */
/* ------------------------------------------------------------------ */
export function Field({ label, htmlFor, error, hint, required, children, className }) {
  return (
    <div className={className}>
      {label && (
        <label htmlFor={htmlFor} className="label">
          {label}
          {required && <span className="ml-0.5 text-clay-500">*</span>}
        </label>
      )}
      {children}
      {hint && !error && <p className="mt-1.5 text-xs text-ink-400">{hint}</p>}
      {error && <p className="mt-1.5 text-xs font-medium text-brick">{error}</p>}
    </div>
  );
}

export function Input({ className, ...rest }) {
  return <input className={cn("input", className)} {...rest} />;
}

export function Textarea({ className, rows = 4, ...rest }) {
  return <textarea rows={rows} className={cn("input resize-y", className)} {...rest} />;
}

export function Select({ className, children, ...rest }) {
  return (
    <select className={cn("input pr-9", className)} {...rest}>
      {children}
    </select>
  );
}

/* ------------------------------------------------------------------ */
/* Display primitives                                                  */
/* ------------------------------------------------------------------ */
export function Card({ className, children, ...rest }) {
  return (
    <div className={cn("card", className)} {...rest}>
      {children}
    </div>
  );
}

const TONES = {
  neutral: "bg-cream-200 text-ink-700",
  success: "bg-moss/10 text-moss",
  warning: "bg-amber/10 text-amber",
  danger: "bg-brick/10 text-brick",
  info: "bg-blue-50 text-blue-700",
  accent: "bg-clay-100 text-clay-700",
};

export function Badge({ tone = "neutral", className, children, dot = false }) {
  return (
    <span className={cn("badge", TONES[tone] || TONES.neutral, className)}>
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}

export function Alert({ tone = "info", title, children, className, action }) {
  const map = {
    info: { cls: "border-blue-200 bg-blue-50 text-blue-900", icon: "info" },
    success: { cls: "border-moss/30 bg-moss/10 text-moss", icon: "checkCircle" },
    warning: { cls: "border-amber/30 bg-amber/10 text-amber", icon: "alert" },
    error: { cls: "border-brick/30 bg-brick/10 text-brick", icon: "alert" },
  };
  const cfg = map[tone] || map.info;
  return (
    <div className={cn("flex items-start gap-3 rounded-xl border px-4 py-3 text-sm", cfg.cls, className)} role="alert">
      <Icon name={cfg.icon} className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={title ? "mt-0.5 opacity-90" : ""}>{children}</div>}
      </div>
      {action}
    </div>
  );
}

export function Skeleton({ className }) {
  return <div className={cn("animate-pulse rounded-xl bg-cream-200", className)} />;
}

export function Avatar({ name, size = "md", className }) {
  const sizes = {
    sm: "h-8 w-8 text-xs",
    md: "h-10 w-10 text-sm",
    lg: "h-14 w-14 text-lg",
  };
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full bg-clay-100 font-semibold text-clay-700",
        sizes[size],
        className
      )}
    >
      {initials(name)}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* States                                                              */
/* ------------------------------------------------------------------ */
export function EmptyState({ icon = "inbox", title, description, action, className }) {
  return (
    <div className={cn("flex flex-col items-center justify-center rounded-2xl border border-dashed border-cream-300 bg-cream-50 px-6 py-14 text-center", className)}>
      <span className="mb-4 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-cream-200 text-ink-500">
        <Icon name={icon} className="h-6 w-6" />
      </span>
      <h3 className="font-display text-xl text-ink">{title}</h3>
      {description && <p className="mt-2 max-w-md text-sm text-ink-500">{description}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry, className }) {
  return (
    <div className={cn("flex flex-col items-center rounded-2xl border border-brick/20 bg-brick/5 px-6 py-12 text-center", className)}>
      <Icon name="alert" className="mb-3 h-7 w-7 text-brick" />
      <p className="font-semibold text-ink">We couldn’t load this</p>
      <p className="mt-1 max-w-md text-sm text-ink-500">{message || "Please try again."}</p>
      {onRetry && (
        <Button variant="outline" size="sm" icon="refresh" className="mt-5" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Layout helpers                                                      */
/* ------------------------------------------------------------------ */
export function PageHeader({ eyebrow, title, description, actions, className }) {
  return (
    <div className={cn("flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div>
        {eyebrow && (
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.22em] text-clay-500">{eyebrow}</p>
        )}
        <h1 className="font-display text-3xl text-ink sm:text-4xl">{title}</h1>
        {description && <p className="mt-2 max-w-2xl text-sm leading-6 text-ink-500">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-3">{actions}</div>}
    </div>
  );
}

export function StatCard({ label, value, hint, icon, tone = "neutral", className, loading }) {
  const iconTone = {
    neutral: "bg-cream-200 text-ink-700",
    accent: "bg-clay-100 text-clay-600",
    success: "bg-moss/10 text-moss",
    warning: "bg-amber/10 text-amber",
    info: "bg-blue-50 text-blue-700",
  };
  return (
    <div className={cn("card p-5", className)}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-ink-500">{label}</p>
        {icon && (
          <span className={cn("inline-flex h-9 w-9 items-center justify-center rounded-xl", iconTone[tone] || iconTone.neutral)}>
            <Icon name={icon} className="h-[18px] w-[18px]" />
          </span>
        )}
      </div>
      {loading ? (
        <Skeleton className="mt-3 h-9 w-24" />
      ) : (
        <p className="mt-2 font-display text-3xl text-ink">{value}</p>
      )}
      {hint && <p className="mt-1.5 text-xs text-ink-400">{hint}</p>}
    </div>
  );
}

export function Tabs({ tabs, value, onChange, className }) {
  return (
    <div className={cn("flex flex-wrap gap-1.5 rounded-2xl border border-cream-300 bg-white p-1.5", className)} role="tablist">
      {tabs.map((tab) => {
        const active = tab.key === value;
        return (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.key)}
            className={cn(
              "inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition",
              active ? "bg-ink text-cream-50 shadow-sm" : "text-ink-500 hover:bg-cream-100 hover:text-ink"
            )}
          >
            {tab.label}
            {typeof tab.count === "number" && (
              <span className={cn("rounded-full px-2 py-0.5 text-[11px]", active ? "bg-white/15" : "bg-cream-200 text-ink-600")}>
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function Pagination({ page, totalPages, onChange, className }) {
  if (!totalPages || totalPages <= 1) return null;
  const pages = [];
  for (let i = 1; i <= totalPages; i += 1) {
    if (i === 1 || i === totalPages || Math.abs(i - page) <= 1) pages.push(i);
    else if (pages[pages.length - 1] !== "…") pages.push("…");
  }
  return (
    <nav className={cn("flex items-center justify-center gap-1.5", className)} aria-label="Pagination">
      <button
        type="button"
        onClick={() => onChange(page - 1)}
        disabled={page <= 1}
        className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-cream-300 bg-white text-ink transition hover:border-ink disabled:opacity-40"
        aria-label="Previous page"
      >
        <Icon name="chevronLeft" className="h-4 w-4" />
      </button>
      {pages.map((p, idx) =>
        p === "…" ? (
          <span key={`gap-${idx}`} className="px-2 text-ink-400">
            …
          </span>
        ) : (
          <button
            key={p}
            type="button"
            onClick={() => onChange(p)}
            aria-current={p === page ? "page" : undefined}
            className={cn(
              "h-10 min-w-10 rounded-xl px-3 text-sm font-semibold transition",
              p === page ? "bg-ink text-cream-50" : "border border-cream-300 bg-white text-ink hover:border-ink"
            )}
          >
            {p}
          </button>
        )
      )}
      <button
        type="button"
        onClick={() => onChange(page + 1)}
        disabled={page >= totalPages}
        className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-cream-300 bg-white text-ink transition hover:border-ink disabled:opacity-40"
        aria-label="Next page"
      >
        <Icon name="chevronRight" className="h-4 w-4" />
      </button>
    </nav>
  );
}

/* ------------------------------------------------------------------ */
/* Stars                                                               */
/* ------------------------------------------------------------------ */
export function Stars({ value = 0, count, size = "md", className }) {
  const px = size === "sm" ? "h-3.5 w-3.5" : size === "lg" ? "h-6 w-6" : "h-4 w-4";
  const rounded = Math.round(Number(value) || 0);
  return (
    <span className={cn("inline-flex items-center gap-1", className)}>
      <span className="inline-flex">
        {[1, 2, 3, 4, 5].map((n) => (
          <Icon
            key={n}
            name="star"
            className={cn(px, n <= rounded ? "fill-clay-500 text-clay-500" : "text-cream-400")}
          />
        ))}
      </span>
      {typeof count === "number" && (
        <span className="text-xs text-ink-500">
          {Number(value || 0).toFixed(1)} ({count})
        </span>
      )}
    </span>
  );
}

export function StarInput({ value, onChange, size = "lg" }) {
  const px = size === "lg" ? "h-8 w-8" : "h-6 w-6";
  return (
    <div className="inline-flex items-center gap-1">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          onClick={() => onChange(n)}
          aria-label={`Rate ${n} star${n > 1 ? "s" : ""}`}
          className="rounded p-0.5 transition hover:scale-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-clay-500"
        >
          <Icon
            name="star"
            className={cn(px, n <= value ? "fill-clay-500 text-clay-500" : "text-cream-400")}
          />
        </button>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Modal                                                               */
/* ------------------------------------------------------------------ */
export function Modal({ open, onClose, title, subtitle, children, footer, size = "md" }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open) return null;

  const widths = {
    sm: "max-w-md",
    md: "max-w-lg",
    lg: "max-w-2xl",
    xl: "max-w-4xl",
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-ink/50 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cn(
          "max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-cream-50 shadow-lift sm:rounded-3xl scroll-thin",
          widths[size] || widths.md
        )}
      >
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-cream-300 bg-cream-50/95 px-6 py-5 backdrop-blur">
          <div>
            <h2 className="font-display text-2xl text-ink">{title}</h2>
            {subtitle && <p className="mt-1 text-sm text-ink-500">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-full p-2 text-ink-500 transition hover:bg-cream-200 hover:text-ink"
          >
            <Icon name="x" className="h-5 w-5" />
          </button>
        </div>
        <div className="px-6 py-5">{children}</div>
        {footer && (
          <div className="flex flex-wrap justify-end gap-3 border-t border-cream-300 bg-cream-50 px-6 py-4">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
