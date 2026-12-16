import React from "react";
import { Link } from "react-router-dom";

function Footer() {
  return (
    <footer className="border-t border-[#353a35] bg-[#1f2421] py-14 text-white">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 border-b border-[#353a35] pb-12 md:grid-cols-[1.5fr_1fr_1fr]">
          <div>
            <div className="text-2xl font-semibold tracking-[-0.03em]">LeaseYourCar<span className="text-[#d59a78]">.</span></div>
            <p className="mt-4 max-w-sm leading-7 text-[#b7b9b2]">
              A considered way to find and share cars with local owners.
            </p>
          </div>
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-[#d59a78]">Explore</h3>
            <div className="mt-5 space-y-3">
              <Link to="/" className="block text-sm text-[#b7b9b2] transition hover:text-white">Home</Link>
              <Link to="/cars" className="block text-sm text-[#b7b9b2] transition hover:text-white">Browse cars</Link>
            </div>
          </div>
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-[#d59a78]">Owners</h3>
            <div className="mt-5 space-y-3">
              <Link to="/add-car" className="block text-sm text-[#b7b9b2] transition hover:text-white">List your car</Link>
              <Link to="/owner-dashboard" className="block text-sm text-[#b7b9b2] transition hover:text-white">Owner dashboard</Link>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3 pt-7 text-sm text-[#858980] md:flex-row md:items-center md:justify-between">
          <p>© 2026 LeaseYourCar</p>
          <p>Built for better journeys and better car sharing.</p>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
