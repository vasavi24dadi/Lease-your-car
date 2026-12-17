import React from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

function Footer() {
  const { isAuthenticated, isOwner } = useAuth();

  return (
    <footer className="mt-auto w-full border-t border-ink-700/40 bg-ink py-12 text-cream-100 sm:py-14">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid min-w-0 grid-cols-1 gap-8 border-b border-white/10 pb-10 sm:gap-10 sm:pb-12 md:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <div>
            <p className="font-display text-2xl">
              LeaseYourCar<span className="text-clay-400">.</span>
            </p>
            <p className="mt-4 max-w-xs text-sm leading-6 text-cream-300">
              A considered way to find and share cars with trusted local owners — clear pricing, real
              listings, and a direct line to the people behind the wheel.
            </p>
          </div>
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-clay-400">Explore</h3>
            <div className="mt-4 space-y-3 text-sm text-cream-300">
              <Link to="/" className="block transition hover:text-white">Home</Link>
              <Link to="/cars" className="block transition hover:text-white">Browse cars</Link>
              <Link to="/register" className="block transition hover:text-white">Create an account</Link>
            </div>
          </div>
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-clay-400">Owners</h3>
            <div className="mt-4 space-y-3 text-sm text-cream-300">
              <Link to={isOwner ? "/owner/cars/new" : "/register?role=owner"} className="block transition hover:text-white">
                List your car
              </Link>
              <Link to={isAuthenticated && isOwner ? "/owner" : "/login"} className="block transition hover:text-white">
                Owner dashboard
              </Link>
              <Link to={isOwner ? "/owner/earnings" : "/login"} className="block transition hover:text-white">
                Earnings
              </Link>
            </div>
          </div>
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-clay-400">Renters</h3>
            <div className="mt-4 space-y-3 text-sm text-cream-300">
              <Link to="/cars" className="block transition hover:text-white">Find a car</Link>
              <Link to={isAuthenticated && !isOwner ? "/dashboard/bookings" : "/login"} className="block transition hover:text-white">
                My bookings
              </Link>
              <Link to={isAuthenticated && !isOwner ? "/dashboard/saved" : "/login"} className="block transition hover:text-white">
                Saved cars
              </Link>
            </div>
          </div>
        </div>
        <div className="flex flex-col gap-3 pt-7 text-sm text-cream-400 md:flex-row md:items-center md:justify-between">
          <p>© {new Date().getFullYear()} LeaseYourCar. All rights reserved.</p>
          <p>Built for better journeys and better car sharing.</p>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
