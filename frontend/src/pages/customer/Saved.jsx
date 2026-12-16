import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import API, { getErrorMessage } from "../../api/axios";
import CarCard from "../../components/CarCard";
import { Icon } from "../../components/icons";
import { Alert, Button, EmptyState, ErrorState, PageHeader, Skeleton } from "../../components/ui";

export default function Saved() {
  const [cars, setCars] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [removingId, setRemovingId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await API.get("/saved-cars");
      setCars(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setError(getErrorMessage(err, "Could not load your saved cars"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const unsave = async (car) => {
    setNotice("");
    setError("");
    setRemovingId(car.id);
    try {
      await API.delete(`/saved-cars/${car.id}`);
      setCars((prev) => prev.filter((c) => c.id !== car.id));
      setNotice(`${car.car_name} was removed from your saved cars.`);
    } catch (err) {
      setError(getErrorMessage(err, "Could not remove this car from your wishlist"));
    } finally {
      setRemovingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Wishlist"
        title="Saved cars"
        description="Cars you’ve bookmarked to compare or book later."
        actions={
          <Link to="/cars" className="btn-outline">
            <Icon name="search" className="h-4 w-4" /> Browse more cars
          </Link>
        }
      />

      {notice && <Alert tone="success">{notice}</Alert>}
      {error && <Alert tone="error">{error}</Alert>}

      {loading ? (
        <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3].map((n) => (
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
      ) : error && cars.length === 0 ? (
        <ErrorState message={error} onRetry={load} />
      ) : cars.length === 0 ? (
        <EmptyState
          icon="heart"
          title="No saved cars yet"
          description="Tap the heart on any car while browsing to keep it here for later."
          action={
            <Link to="/cars" className="btn-accent">
              Browse cars
            </Link>
          }
        />
      ) : (
        <>
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-ink-500">
              <span className="font-semibold text-ink">{cars.length}</span>{" "}
              {cars.length === 1 ? "car saved" : "cars saved"}
            </p>
            {removingId && (
              <span className="text-xs text-ink-400">
                <Button size="sm" variant="ghost" loading>
                  Updating…
                </Button>
              </span>
            )}
          </div>
          <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
            {cars.map((car) => (
              <CarCard key={car.id} car={car} saved showSave onToggleSave={unsave} />
            ))}
          </div>
          {cars.some((c) => c.is_active === false) && (
            <p className="text-xs text-ink-400">
              Some saved cars are currently hidden by their owners and can’t be booked right now.
            </p>
          )}
        </>
      )}
    </div>
  );
}
