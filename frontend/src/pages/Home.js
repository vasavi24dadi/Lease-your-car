import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import API from "../api/axios";
import CarCard from "../components/CarCard";
import { Icon } from "../components/icons";
import { Button, EmptyState, ErrorState, Skeleton } from "../components/ui";
import { todayStr } from "../lib/format";

const STEPS = [
  {
    icon: "search",
    title: "Find your car",
    text: "Search by city, brand or category and compare real listings from local owners.",
  },
  {
    icon: "calendar",
    title: "Request a booking",
    text: "Pick your dates and estimated distance. The price is calculated transparently per km.",
  },
  {
    icon: "message",
    title: "Coordinate & drive",
    text: "Once the owner approves, message them directly to arrange pickup and hit the road.",
  },
];

const PERKS = [
  { icon: "wallet", title: "Clear per-km pricing", text: "No hidden fees — the total is distance × the owner’s rate." },
  { icon: "shield", title: "Reviewed community", text: "Ratings and reviews come only from completed rentals." },
  { icon: "message", title: "Direct messaging", text: "Chat with the owner or renter inside every booking." },
  { icon: "clock", title: "Live updates", text: "Get notified the moment a request is approved or declined." },
];

export default function Home() {
  const navigate = useNavigate();
  const [location, setLocation] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const [meta, setMeta] = useState(null);
  const [featured, setFeatured] = useState([]);
  const [totalCars, setTotalCars] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const [metaRes, carsRes] = await Promise.all([
        API.get("/cars/meta"),
        API.get("/cars", { params: { sort: "rating", limit: 6, page: 1 } }),
      ]);
      setMeta(metaRes.data || null);
      setFeatured(Array.isArray(carsRes.data) ? carsRes.data : []);
      const count = Number(carsRes.headers?.["x-total-count"]);
      setTotalCars(Number.isFinite(count) ? count : (carsRes.data || []).length);
    } catch (err) {
      setError("We couldn’t load the latest listings right now.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const search = (e) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (location.trim()) params.set("location", location.trim());
    if (fromDate) params.set("from", fromDate);
    if (toDate) params.set("to", toDate);
    navigate(`/cars${params.toString() ? `?${params.toString()}` : ""}`);
  };

  const popularLocations = (meta?.locations || []).slice(0, 6);

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-cream-50 via-cream-100 to-clay-50" />
        <div
          className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-clay-200/40 blur-3xl"
          aria-hidden="true"
        />
        <div className="relative mx-auto max-w-7xl px-4 pb-20 pt-14 sm:px-6 lg:px-8 lg:pb-28 lg:pt-24">
          <div className="grid items-center gap-14 lg:grid-cols-[1.1fr_0.9fr]">
            <div>
              <span className="chip bg-white">
                <Icon name="sparkles" className="h-3.5 w-3.5 text-clay-500" />
                Car sharing, made personal
              </span>
              <h1 className="mt-5 font-display text-4xl leading-[1.08] text-ink sm:text-5xl lg:text-6xl">
                Find a car that fits the trip —{" "}
                <span className="text-clay-500">from people nearby.</span>
              </h1>
              <p className="mt-5 max-w-xl text-base leading-7 text-ink-500 sm:text-lg">
                LeaseYourCar connects renters with trusted local car owners. Browse real listings,
                book with transparent per-km pricing, and message directly to arrange pickup.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link to="/cars" className="btn-accent">
                  Browse cars
                  <Icon name="arrowRight" className="h-4 w-4" />
                </Link>
                <Link to="/register?role=owner" className="btn-outline">
                  List your car
                </Link>
              </div>

              {!loading && !error && (
                <div className="mt-9 flex flex-wrap gap-x-8 gap-y-3 text-sm">
                  <div>
                    <p className="font-display text-2xl text-ink">{totalCars ?? 0}</p>
                    <p className="text-ink-500">cars available now</p>
                  </div>
                  {meta?.locations?.length > 0 && (
                    <div>
                      <p className="font-display text-2xl text-ink">{meta.locations.length}</p>
                      <p className="text-ink-500">cities & locations</p>
                    </div>
                  )}
                  {meta?.categories?.length > 0 && (
                    <div>
                      <p className="font-display text-2xl text-ink">{meta.categories.length}</p>
                      <p className="text-ink-500">car categories</p>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Search card */}
            <div className="card p-6 shadow-lift sm:p-7">
              <h2 className="font-display text-2xl text-ink">Where are you headed?</h2>
              <p className="mt-1 text-sm text-ink-500">Search live listings in seconds.</p>
              <form onSubmit={search} className="mt-5 space-y-4">
                <div>
                  <label htmlFor="hero-location" className="label">
                    Pickup location
                  </label>
                  <div className="relative">
                    <Icon
                      name="mapPin"
                      className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400"
                    />
                    <input
                      id="hero-location"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder="City or area, e.g. Mumbai"
                      className="input pl-10"
                      list="hero-locations"
                    />
                    <datalist id="hero-locations">
                      {(meta?.locations || []).map((loc) => (
                        <option key={loc} value={loc} />
                      ))}
                    </datalist>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="hero-from" className="label">
                      From
                    </label>
                    <input
                      id="hero-from"
                      type="date"
                      min={todayStr()}
                      value={fromDate}
                      onChange={(e) => setFromDate(e.target.value)}
                      className="input"
                    />
                  </div>
                  <div>
                    <label htmlFor="hero-to" className="label">
                      To
                    </label>
                    <input
                      id="hero-to"
                      type="date"
                      min={fromDate || todayStr()}
                      value={toDate}
                      onChange={(e) => setToDate(e.target.value)}
                      className="input"
                    />
                  </div>
                </div>

                <Button type="submit" variant="primary" className="w-full" icon="search">
                  Search cars
                </Button>
              </form>

              {popularLocations.length > 0 && (
                <div className="mt-5 border-t border-cream-200 pt-5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-ink-400">
                    Popular locations
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {popularLocations.map((loc) => (
                      <Link
                        key={loc}
                        to={`/cars?location=${encodeURIComponent(loc)}`}
                        className="chip transition hover:border-clay-400 hover:bg-clay-50"
                      >
                        {loc}
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Browse categories */}
      {meta?.categories?.length > 0 && (
        <section className="border-y border-cream-300 bg-white">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-5 sm:px-6 lg:px-8">
            <span className="mr-2 text-xs font-semibold uppercase tracking-wider text-ink-400">
              Browse by type
            </span>
            {meta.categories.map((cat) => (
              <Link
                key={cat}
                to={`/cars?category=${encodeURIComponent(cat)}`}
                className="chip transition hover:border-clay-400 hover:bg-clay-50 hover:text-clay-700"
              >
                {cat}
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Featured cars */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-clay-500">Top rated</p>
            <h2 className="mt-2 font-display text-3xl text-ink sm:text-4xl">Cars people love</h2>
            <p className="mt-2 max-w-xl text-sm leading-6 text-ink-500">
              Real listings from our community, ordered by renter ratings.
            </p>
          </div>
          {featured.length > 0 && (
            <Link to="/cars" className="btn-outline w-fit">
              View all cars
              <Icon name="arrowRight" className="h-4 w-4" />
            </Link>
          )}
        </div>

        <div className="mt-8">
          {loading ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div key={n} className="card overflow-hidden">
                  <Skeleton className="h-52 w-full rounded-none" />
                  <div className="space-y-3 p-5">
                    <Skeleton className="h-3 w-24" />
                    <Skeleton className="h-6 w-3/4" />
                    <Skeleton className="h-4 w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          ) : error ? (
            <ErrorState message={error} onRetry={load} />
          ) : featured.length === 0 ? (
            <EmptyState
              icon="car"
              title="No cars listed yet"
              description="Be the first to share a car with the community. Listings will appear here as soon as an owner publishes one."
              action={
                <Link to="/register?role=owner" className="btn-accent">
                  List your car
                </Link>
              }
            />
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {featured.map((car) => (
                <CarCard key={car.id} car={car} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* How it works */}
      <section className="bg-ink py-16 text-cream-100 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-clay-400">Simple by design</p>
            <h2 className="mt-2 font-display text-3xl sm:text-4xl">How LeaseYourCar works</h2>
            <p className="mt-3 text-sm leading-6 text-cream-300">
              Three straightforward steps from searching to sitting behind the wheel.
            </p>
          </div>
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {STEPS.map((step, idx) => (
              <div key={step.title} className="rounded-2xl border border-white/10 bg-white/[0.04] p-6">
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-clay-500/20 text-clay-400">
                    <Icon name={step.icon} className="h-5 w-5" />
                  </span>
                  <span className="font-display text-3xl text-white/15">0{idx + 1}</span>
                </div>
                <h3 className="mt-5 font-display text-xl text-white">{step.title}</h3>
                <p className="mt-2 text-sm leading-6 text-cream-300">{step.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Perks + owner CTA */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="grid gap-12 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-clay-500">Why LeaseYourCar</p>
            <h2 className="mt-2 font-display text-3xl text-ink sm:text-4xl">
              Built for trust on both sides of the keys.
            </h2>
            <div className="mt-8 grid gap-6 sm:grid-cols-2">
              {PERKS.map((perk) => (
                <div key={perk.title} className="flex items-start gap-3.5">
                  <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-clay-100 text-clay-600">
                    <Icon name={perk.icon} className="h-5 w-5" />
                  </span>
                  <div>
                    <h3 className="font-semibold text-ink">{perk.title}</h3>
                    <p className="mt-1 text-sm leading-6 text-ink-500">{perk.text}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="card overflow-hidden bg-gradient-to-br from-clay-500 to-clay-700 p-8 text-white">
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15">
              <Icon name="car" className="h-6 w-6" />
            </span>
            <h2 className="mt-5 font-display text-3xl">Have a car sitting idle?</h2>
            <p className="mt-3 text-sm leading-6 text-white/85">
              Turn it into income. List your car for free, set your own per-km rate, and approve every
              booking request before it’s confirmed.
            </p>
            <ul className="mt-5 space-y-2 text-sm text-white/90">
              {["You control availability", "Approve or decline every request", "Track earnings in your dashboard"].map(
                (item) => (
                  <li key={item} className="flex items-center gap-2">
                    <Icon name="checkCircle" className="h-4 w-4 shrink-0" />
                    {item}
                  </li>
                )
              )}
            </ul>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                to="/register?role=owner"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-clay-700 transition hover:bg-cream-100"
              >
                List your car
                <Icon name="arrowRight" className="h-4 w-4" />
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center justify-center rounded-xl border border-white/30 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
              >
                Owner sign in
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
