import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import API, { getErrorMessage, getImageUrl } from "../../api/axios";
import { Icon } from "../../components/icons";
import {
  Alert,
  Badge,
  Button,
  EmptyState,
  ErrorState,
  Modal,
  PageHeader,
  Skeleton,
  Stars,
} from "../../components/ui";
import { carImages, formatCurrency } from "../../lib/format";

export default function MyCars() {
  const [cars, setCars] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await API.get("/cars/owner/mine");
      setCars(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setError(getErrorMessage(err, "Could not load your cars"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const toggleActive = async (car) => {
    setNotice("");
    setError("");
    setBusyId(car.id);
    try {
      const res = await API.patch(`/cars/${car.id}/status`, { is_active: !car.is_active });
      setCars((prev) =>
        prev.map((c) =>
          c.id === car.id ? { ...c, is_active: res.data.car?.is_active ?? !car.is_active } : c
        )
      );
      setNotice(res.data.message || "Listing updated");
    } catch (err) {
      setError(getErrorMessage(err, "Could not update the listing status"));
    } finally {
      setBusyId(null);
    }
  };

  const removeCar = async () => {
    if (!confirmDelete) return;
    const car = confirmDelete;
    setConfirmDelete(null);
    setNotice("");
    setError("");
    setBusyId(car.id);
    try {
      const res = await API.delete(`/cars/${car.id}`);
      if (res.data.softDeleted) {
        setCars((prev) => prev.map((c) => (c.id === car.id ? { ...c, is_active: false } : c)));
        setNotice(res.data.message);
      } else {
        setCars((prev) => prev.filter((c) => c.id !== car.id));
        setNotice(res.data.message || "Car deleted");
      }
    } catch (err) {
      setError(getErrorMessage(err, "Could not delete this car"));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Fleet"
        title="My cars"
        description="Manage your listings, availability and photos."
        actions={
          <Link to="/owner/cars/new" className="btn-accent">
            <Icon name="plus" className="h-4 w-4" /> Add a car
          </Link>
        }
      />

      {notice && <Alert tone="success">{notice}</Alert>}
      {error && <Alert tone="error">{error}</Alert>}

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((n) => (
            <Skeleton key={n} className="h-36 w-full rounded-2xl" />
          ))}
        </div>
      ) : error && cars.length === 0 ? (
        <ErrorState message={error} onRetry={load} />
      ) : cars.length === 0 ? (
        <EmptyState
          icon="car"
          title="You haven’t listed any cars yet"
          description="Publish your first car with a few photos and a per-km rate. It takes just a couple of minutes."
          action={
            <Link to="/owner/cars/new" className="btn-accent">
              <Icon name="plus" className="h-4 w-4" /> Add your first car
            </Link>
          }
        />
      ) : (
        <ul className="space-y-4">
          {cars.map((car) => {
            const img = carImages(car)[0];
            const busy = busyId === car.id;
            return (
              <li key={car.id} className="card overflow-hidden">
                <div className="flex flex-col gap-5 p-5 sm:flex-row">
                  <Link
                    to={`/cars/${car.id}`}
                    className="relative block h-40 w-full shrink-0 overflow-hidden rounded-xl bg-cream-200 sm:h-32 sm:w-48"
                  >
                    {img ? (
                      <img
                        src={getImageUrl(img)}
                        alt={car.car_name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span className="flex h-full w-full items-center justify-center text-ink-400">
                        <Icon name="car" className="h-8 w-8" />
                      </span>
                    )}
                  </Link>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold uppercase tracking-wider text-clay-500">
                          {[car.brand, car.category].filter(Boolean).join(" · ") || "Listing"}
                        </p>
                        <h2 className="truncate font-display text-xl text-ink">{car.car_name}</h2>
                        <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-500">
                          <Icon name="mapPin" className="h-4 w-4" /> {car.location}
                        </p>
                      </div>
                      <Badge tone={car.is_active ? "success" : "neutral"} dot>
                        {car.is_active ? "Active" : "Hidden"}
                      </Badge>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
                      <span className="font-semibold text-ink">
                        {formatCurrency(car.price_per_km)}/km
                      </span>
                      {Number(car.total_ratings) > 0 ? (
                        <Stars value={car.avg_rating} count={Number(car.total_ratings)} size="sm" />
                      ) : (
                        <span className="text-xs text-ink-400">No reviews yet</span>
                      )}
                      <span className="text-xs text-ink-500">
                        {car.active_bookings || 0} active · {car.total_bookings || 0} total bookings
                      </span>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2">
                      <Link to={`/owner/cars/${car.id}/edit`} className="btn-outline btn-sm">
                        <Icon name="edit" className="h-3.5 w-3.5" /> Edit
                      </Link>
                      <Link to={`/cars/${car.id}`} className="btn-ghost btn-sm">
                        <Icon name="eye" className="h-3.5 w-3.5" /> View listing
                      </Link>
                      <Button
                        size="sm"
                        variant="outline"
                        loading={busy}
                        icon={car.is_active ? "eyeOff" : "eye"}
                        onClick={() => toggleActive(car)}
                      >
                        {car.is_active ? "Deactivate" : "Activate"}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-brick hover:bg-brick/5"
                        icon="trash"
                        disabled={busy}
                        onClick={() => setConfirmDelete(car)}
                      >
                        Delete
                      </Button>
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Modal
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        title="Delete this listing?"
        subtitle={confirmDelete?.car_name}
        footer={
          <>
            <Button variant="outline" onClick={() => setConfirmDelete(null)}>
              Keep listing
            </Button>
            <Button variant="danger" onClick={removeCar} icon="trash">
              Delete car
            </Button>
          </>
        }
      >
        <p className="text-sm leading-6 text-ink-600">
          {confirmDelete && Number(confirmDelete.total_bookings) > 0 ? (
            <>
              This car has booking history, so it will be <strong>hidden from search</strong> rather than
              permanently removed. Existing bookings and reviews stay intact.
            </>
          ) : (
            "This car has no bookings yet and will be permanently removed. This cannot be undone."
          )}
        </p>
      </Modal>
    </div>
  );
}
