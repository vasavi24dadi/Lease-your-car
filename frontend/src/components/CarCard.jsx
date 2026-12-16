import React from "react";
import { Link } from "react-router-dom";
import { getImageUrl } from "../api/axios";
import { carImages, cn, formatCurrency } from "../lib/format";
import { Icon } from "./icons";
import { Stars } from "./ui";

export default function CarCard({ car, saved = false, onToggleSave, showSave = false }) {
  const img = carImages(car)[0];
  const specs = [
    car.seats ? { icon: "users", label: `${car.seats} seats` } : null,
    car.fuel_type ? { icon: "fuel", label: car.fuel_type } : null,
    car.transmission ? { icon: "gear", label: car.transmission } : null,
  ].filter(Boolean);

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-2xl border border-cream-300 bg-white shadow-card transition duration-300 hover:-translate-y-1 hover:shadow-lift">
      <Link to={`/cars/${car.id}`} className="relative block h-52 overflow-hidden bg-cream-200">
        {img ? (
          <img
            src={getImageUrl(img)}
            alt={car.car_name || "Car listing"}
            loading="lazy"
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-ink-400">
            <Icon name="car" className="h-10 w-10" />
            <span className="text-xs">No photo yet</span>
          </div>
        )}
        <span className="absolute bottom-3 left-3 rounded-full bg-white/95 px-3.5 py-1.5 text-sm font-bold text-ink shadow-sm">
          {formatCurrency(car.price_per_km, { decimals: 0 })}
          <span className="text-xs font-medium text-ink-500">/km</span>
        </span>
      </Link>

      {showSave && onToggleSave && (
        <button
          type="button"
          onClick={() => onToggleSave(car)}
          aria-label={saved ? "Remove from saved cars" : "Save car"}
          aria-pressed={saved}
          className={cn(
            "absolute right-3 top-3 inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/95 shadow-sm transition hover:scale-105",
            saved ? "text-clay-500" : "text-ink-400 hover:text-clay-500"
          )}
        >
          <Icon name="heart" className={cn("h-5 w-5", saved && "fill-clay-500")} />
        </button>
      )}

      <div className="flex flex-1 flex-col p-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-clay-500">
          {[car.brand, car.category].filter(Boolean).join(" · ") || "Car"}
        </p>
        <Link to={`/cars/${car.id}`} className="mt-1 block">
          <h3 className="font-display text-xl text-ink transition group-hover:text-clay-600">
            {car.car_name || "Untitled listing"}
          </h3>
        </Link>

        <p className="mt-2 flex items-center gap-1.5 text-sm text-ink-500">
          <Icon name="mapPin" className="h-4 w-4 shrink-0" />
          {car.location || "Location not specified"}
        </p>

        {specs.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-1.5">
            {specs.map((s) => (
              <span key={s.label} className="chip">
                <Icon name={s.icon} className="h-3.5 w-3.5 text-ink-400" />
                {s.label}
              </span>
            ))}
          </div>
        )}

        <div className="mt-5 flex items-center justify-between gap-2 border-t border-cream-200 pt-4">
          {Number(car.total_ratings) > 0 ? (
            <Stars value={car.avg_rating} count={Number(car.total_ratings)} size="sm" />
          ) : (
            <span className="text-xs text-ink-400">New listing</span>
          )}
          <Link
            to={`/cars/${car.id}`}
            className="inline-flex items-center gap-1 text-sm font-semibold text-ink transition hover:text-clay-600"
          >
            View <Icon name="arrowRight" className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </article>
  );
}
