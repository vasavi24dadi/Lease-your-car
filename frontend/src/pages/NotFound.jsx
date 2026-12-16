import React from "react";
import { Link } from "react-router-dom";
import { Icon } from "../components/icons";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-4 py-16 text-center">
      <span className="inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-clay-100 text-clay-600">
        <Icon name="car" className="h-8 w-8" />
      </span>
      <p className="mt-6 text-xs font-semibold uppercase tracking-[0.22em] text-clay-500">Error 404</p>
      <h1 className="mt-2 font-display text-4xl text-ink">This road leads nowhere</h1>
      <p className="mt-3 text-sm leading-6 text-ink-500">
        The page you were looking for doesn’t exist or may have moved. Let’s get you back on track.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link to="/" className="btn-primary">
          Back to home
        </Link>
        <Link to="/cars" className="btn-outline">
          Browse cars
        </Link>
      </div>
    </div>
  );
}
