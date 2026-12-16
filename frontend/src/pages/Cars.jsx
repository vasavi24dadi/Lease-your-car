import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import API, { getErrorMessage } from "../api/axios";
import { useAuth } from "../context/AuthContext";
import CarCard from "../components/CarCard";
import { Icon } from "../components/icons";
import { Alert, Button, EmptyState, ErrorState, Field, Input, Pagination, Select, Skeleton } from "../components/ui";
import { CAR_FIELDS, cn } from "../lib/format";

const PAGE_SIZE = 12;

const SORT_OPTIONS = [
  { value: "newest", label: "Newest first" },
  { value: "price_asc", label: "Price: low to high" },
  { value: "price_desc", label: "Price: high to low" },
  { value: "rating", label: "Top rated" },
  { value: "name", label: "Name A–Z" },
];

const EMPTY_FILTERS = {
  location: "",
  q: "",
  category: "",
  fuel_type: "",
  transmission: "",
  seats: "",
  minPrice: "",
  maxPrice: "",
  sort: "newest",
};

export default function Cars() {
  const { isCustomer, isAuthenticated } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  // Seed initial filters from the URL (from the home page hero / category chips).
  const [filters, setFilters] = useState(() => ({
    ...EMPTY_FILTERS,
    location: searchParams.get("location") || "",
    category: searchParams.get("category") || "",
    q: searchParams.get("q") || "",
    sort: searchParams.get("sort") || "newest",
  }));
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const [page, setPage] = useState(1);
  const [cars, setCars] = useState([]);
  const [total, setTotal] = useState(0);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [savedIds, setSavedIds] = useState([]);
  const [saveError, setSaveError] = useState("");

  const fromDate = searchParams.get("from") || "";
  const toDate = searchParams.get("to") || "";

  // Keep in sync if the user navigates from another page with new query params.
  useEffect(() => {
    const nextLocation = searchParams.get("location");
    const nextCategory = searchParams.get("category");
    const nextQ = searchParams.get("q");
    if (nextLocation !== null || nextCategory !== null || nextQ !== null) {
      setFilters((prev) => ({
        ...prev,
        location: nextLocation ?? prev.location,
        category: nextCategory ?? prev.category,
        q: nextQ ?? prev.q,
      }));
      setPage(1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  useEffect(() => {
    API.get("/cars/meta")
      .then((res) => setMeta(res.data || null))
      .catch(() => setMeta(null));

    if (!isCustomer) return;
    API.get("/saved-cars/ids")
      .then((res) => setSavedIds(Array.isArray(res.data) ? res.data : []))
      .catch(() => {});
  }, [isCustomer]);

  const queryParams = useMemo(() => {
    const params = { page, limit: PAGE_SIZE, sort: filters.sort };
    if (filters.location.trim()) params.location = filters.location.trim();
    if (filters.q.trim()) params.q = filters.q.trim();
    if (filters.category) params.category = filters.category;
    if (filters.fuel_type) params.fuel_type = filters.fuel_type;
    if (filters.transmission) params.transmission = filters.transmission;
    if (filters.seats) params.seats = filters.seats;
    if (filters.minPrice !== "") params.minPrice = filters.minPrice;
    if (filters.maxPrice !== "") params.maxPrice = filters.maxPrice;
    return params;
  }, [page, filters]);

  const loadCars = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await API.get("/cars", { params: queryParams });
      const list = Array.isArray(res.data) ? res.data : [];
      setCars(list);
      const headerTotal = Number(res.headers?.["x-total-count"]);
      setTotal(Number.isFinite(headerTotal) ? headerTotal : list.length);
    } catch (err) {
      setError(getErrorMessage(err, "Could not load cars. Please try again."));
      setCars([]);
    } finally {
      setLoading(false);
    }
  }, [queryParams]);

  useEffect(() => {
    loadCars();
  }, [loadCars]);

  const setFilter = (key) => (e) => {
    const value = e.target.value;
    setFilters((prev) => ({ ...prev, [key]: value }));
    setPage(1);
  };

  const applySearch = (e) => {
    e.preventDefault();
    setPage(1);
    loadCars();
    const params = new URLSearchParams();
    if (filters.location.trim()) params.set("location", filters.location.trim());
    if (filters.category) params.set("category", filters.category);
    if (filters.q.trim()) params.set("q", filters.q.trim());
    setSearchParams(params, { replace: true });
  };

  const resetFilters = () => {
    setFilters(EMPTY_FILTERS);
    setPage(1);
    setSearchParams({}, { replace: true });
  };

  const toggleSave = async (car) => {
    if (!isCustomer) return;
    setSaveError("");
    const isSaved = savedIds.includes(car.id);
    try {
      if (isSaved) {
        await API.delete(`/saved-cars/${car.id}`);
        setSavedIds((prev) => prev.filter((id) => id !== car.id));
      } else {
        await API.post(`/saved-cars/${car.id}`);
        setSavedIds((prev) => [...prev, car.id]);
      }
    } catch (err) {
      setSaveError(getErrorMessage(err, "Could not update your saved cars"));
    }
  };

  const activeFilterCount = [
    filters.category,
    filters.fuel_type,
    filters.transmission,
    filters.seats,
    filters.minPrice,
    filters.maxPrice,
    filters.q.trim(),
  ].filter((v) => v !== "" && v !== null && v !== undefined).length;

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const filterPanel = (
    <form onSubmit={applySearch} className="space-y-5" noValidate>
      <div>
        <label htmlFor="f-q" className="label">
          Keyword
        </label>
        <Input
          id="f-q"
          value={filters.q}
          onChange={setFilter("q")}
          placeholder="Brand or model"
        />
      </div>

      <div>
        <label htmlFor="f-location" className="label">
          Location
        </label>
        <Input
          id="f-location"
          value={filters.location}
          onChange={setFilter("location")}
          placeholder="City or area"
          list="cars-locations"
        />
        <datalist id="cars-locations">
          {(meta?.locations || []).map((loc) => (
            <option key={loc} value={loc} />
          ))}
        </datalist>
      </div>

      <Field label="Category" htmlFor="f-category">
        <Select id="f-category" value={filters.category} onChange={setFilter("category")}>
          <option value="">All categories</option>
          {(meta?.categories?.length ? meta.categories : CAR_FIELDS.categories).map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </Select>
      </Field>

      <Field label="Fuel type" htmlFor="f-fuel">
        <Select id="f-fuel" value={filters.fuel_type} onChange={setFilter("fuel_type")}>
          <option value="">Any fuel</option>
          {(meta?.fuel_types?.length ? meta.fuel_types : CAR_FIELDS.fuelTypes).map((f) => (
            <option key={f} value={f}>
              {f}
            </option>
          ))}
        </Select>
      </Field>

      <Field label="Transmission" htmlFor="f-transmission">
        <Select id="f-transmission" value={filters.transmission} onChange={setFilter("transmission")}>
          <option value="">Any transmission</option>
          {(meta?.transmissions?.length ? meta.transmissions : CAR_FIELDS.transmissions).map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </Select>
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Min seats" htmlFor="f-seats">
          <Select id="f-seats" value={filters.seats} onChange={setFilter("seats")}>
            <option value="">Any</option>
            {[2, 4, 5, 6, 7, 8].map((n) => (
              <option key={n} value={n}>
                {n}+
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Sort by" htmlFor="f-sort">
          <Select id="f-sort" value={filters.sort} onChange={setFilter("sort")}>
            {SORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      <div>
        <span className="label">Price per km (₹)</span>
        <div className="grid grid-cols-2 gap-3">
          <Input
            aria-label="Minimum price per km"
            type="number"
            min="0"
            step="1"
            value={filters.minPrice}
            onChange={setFilter("minPrice")}
            placeholder="Min"
          />
          <Input
            aria-label="Maximum price per km"
            type="number"
            min="0"
            step="1"
            value={filters.maxPrice}
            onChange={setFilter("maxPrice")}
            placeholder="Max"
          />
        </div>
      </div>

      <div className="flex gap-2 pt-1">
        <Button type="submit" variant="primary" className="flex-1" icon="filter">
          Apply filters
        </Button>
        <Button type="button" variant="outline" onClick={resetFilters}>
          Reset
        </Button>
      </div>
    </form>
  );

  return (
    <div className="bg-cream-100">
      {/* Header band */}
      <section className="border-b border-cream-300 bg-gradient-to-br from-cream-50 to-clay-50">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-12">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-clay-500">Browse</p>
          <h1 className="mt-2 font-display text-3xl text-ink sm:text-4xl">Find your drive</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-ink-500">
            Compare real listings from local owners. Filter by location, type, fuel and price to find
            the right fit.
          </p>

          <form onSubmit={applySearch} className="mt-6 flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Icon
                name="search"
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400"
              />
              <input
                aria-label="Search cars"
                value={filters.q}
                onChange={setFilter("q")}
                placeholder="Search by brand, model or keyword…"
                className="input pl-10"
              />
            </div>
            <div className="relative flex-1 sm:max-w-xs">
              <Icon
                name="mapPin"
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400"
              />
              <input
                aria-label="Filter by location"
                value={filters.location}
                onChange={setFilter("location")}
                placeholder="Location"
                className="input pl-10"
                list="cars-locations-top"
              />
              <datalist id="cars-locations-top">
                {(meta?.locations || []).map((loc) => (
                  <option key={loc} value={loc} />
                ))}
              </datalist>
            </div>
            <Button type="submit" variant="accent" icon="search">
              Search
            </Button>
            <Button
              type="button"
              variant="outline"
              icon="filter"
              className="lg:hidden"
              onClick={() => setMobileFiltersOpen((v) => !v)}
              aria-expanded={mobileFiltersOpen}
            >
              Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
            </Button>
          </form>

          {fromDate && toDate && (
            <p className="mt-3 inline-flex items-center gap-2 text-xs text-ink-500">
              <Icon name="calendar" className="h-4 w-4" />
              Showing cars for {fromDate} → {toDate}. Confirm exact availability on the car page.
            </p>
          )}
        </div>
      </section>

      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 lg:grid-cols-[270px_minmax(0,1fr)] lg:px-8">
        {/* Filters (desktop) */}
        <aside className="hidden lg:block">
          <div className="card sticky top-24 p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-xl text-ink">Filters</h2>
              {activeFilterCount > 0 && (
                <span className="badge bg-clay-100 text-clay-700">{activeFilterCount} active</span>
              )}
            </div>
            {filterPanel}
          </div>
        </aside>

        {/* Filters (mobile) */}
        {mobileFiltersOpen && (
          <div className="card p-5 lg:hidden">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-xl text-ink">Filters</h2>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="rounded-lg p-2 text-ink-500 hover:bg-cream-200"
                aria-label="Close filters"
              >
                <Icon name="x" className="h-5 w-5" />
              </button>
            </div>
            {filterPanel}
          </div>
        )}

        <main className="min-w-0">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-ink-500">
              {loading ? (
                "Searching…"
              ) : (
                <>
                  <span className="font-semibold text-ink">{total}</span>{" "}
                  {total === 1 ? "car" : "cars"} found
                </>
              )}
            </p>
            <div className="flex items-center gap-2">
              <label htmlFor="sort-mobile" className="text-xs font-semibold uppercase tracking-wider text-ink-400">
                Sort
              </label>
              <select
                id="sort-mobile"
                value={filters.sort}
                onChange={(e) => {
                  setFilters((prev) => ({ ...prev, sort: e.target.value }));
                  setPage(1);
                }}
                className="input w-auto py-2 text-xs"
              >
                {SORT_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {saveError && (
            <Alert tone="error" className="mb-5">
              {saveError}
            </Alert>
          )}

          {!isAuthenticated && (
            <Alert tone="info" className="mb-5">
              Browsing is open to everyone. <span className="font-semibold">Sign in as a customer</span> when
              you’re ready to book or save a car.
            </Alert>
          )}

          {loading ? (
            <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="card overflow-hidden">
                  <Skeleton className="h-52 w-full rounded-none" />
                  <div className="space-y-3 p-5">
                    <Skeleton className="h-3 w-24" />
                    <Skeleton className="h-6 w-3/4" />
                    <Skeleton className="h-4 w-1/2" />
                    <Skeleton className="h-4 w-full" />
                  </div>
                </div>
              ))}
            </div>
          ) : error ? (
            <ErrorState message={error} onRetry={loadCars} />
          ) : cars.length === 0 ? (
            <EmptyState
              icon="search"
              title="No cars match these filters"
              description="Try widening your search — remove a filter, pick another location or raise your budget."
              action={
                activeFilterCount > 0 || filters.location ? (
                  <Button variant="outline" icon="refresh" onClick={resetFilters}>
                    Clear all filters
                  </Button>
                ) : null
              }
            />
          ) : (
            <>
              <div className={cn("grid gap-6 sm:grid-cols-2 xl:grid-cols-3", loading && "opacity-60")}>
                {cars.map((car) => (
                  <CarCard
                    key={car.id}
                    car={car}
                    saved={isCustomer && savedIds.includes(car.id)}
                    showSave={isCustomer}
                    onToggleSave={toggleSave}
                  />
                ))}
              </div>

              <Pagination
                page={page}
                totalPages={totalPages}
                onChange={(next) => {
                  setPage(next);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className="mt-10"
              />
            </>
          )}
        </main>
      </div>
    </div>
  );
}
