import React, { useEffect, useMemo, useState } from "react";
import API, { getErrorMessage, getImageUrl } from "../api/axios";
import { CAR_FIELDS, carImages } from "../lib/format";
import { Alert, Button, Field, Input, Select, Textarea } from "./ui";
import { Icon } from "./icons";

const EMPTY = {
  car_name: "",
  brand: "",
  category: "",
  location: "",
  price_per_km: "",
  seats: "",
  fuel_type: "",
  transmission: "",
  description: "",
};

export default function CarForm({ car = null, onSaved }) {
  const isEdit = Boolean(car?.id);
  const [form, setForm] = useState(EMPTY);
  const [existingImages, setExistingImages] = useState([]);
  const [newFiles, setNewFiles] = useState([]);
  const [progress, setProgress] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [removing, setRemoving] = useState("");

  useEffect(() => {
    if (car) {
      setForm({
        car_name: car.car_name || "",
        brand: car.brand || "",
        category: car.category || "",
        location: car.location || "",
        price_per_km: car.price_per_km ?? "",
        seats: car.seats ?? "",
        fuel_type: car.fuel_type || "",
        transmission: car.transmission || "",
        description: car.description || "",
      });
      setExistingImages(carImages(car));
    } else {
      setForm(EMPTY);
      setExistingImages([]);
    }
  }, [car]);

  const previews = useMemo(() => newFiles.map((file) => URL.createObjectURL(file)), [newFiles]);
  useEffect(() => () => previews.forEach((url) => URL.revokeObjectURL(url)), [previews]);

  const set = (key) => (e) => setForm((prev) => ({ ...prev, [key]: e.target.value }));

  const onPickFiles = (e) => {
    const picked = Array.from(e.target.files || []);
    if (picked.length === 0) return;
    setNewFiles((prev) => [...prev, ...picked].slice(0, 6));
    e.target.value = "";
  };

  const removeNewFile = (idx) => setNewFiles((prev) => prev.filter((_, i) => i !== idx));

  const removeExistingImage = async (url) => {
    setError("");
    setRemoving(url);
    try {
      const res = await API.delete(`/cars/${car.id}/images`, { data: { url } });
      setExistingImages(carImages(res.data));
    } catch (err) {
      setError(getErrorMessage(err, "Could not remove the image"));
    } finally {
      setRemoving("");
    }
  };

  const validate = () => {
    if (!form.car_name.trim()) return "Car name is required";
    if (!form.location.trim()) return "Location is required";
    const price = Number(form.price_per_km);
    if (!Number.isFinite(price) || price <= 0) return "Enter a valid price per km";
    if (form.seats !== "" && (!Number.isInteger(Number(form.seats)) || Number(form.seats) < 1)) {
      return "Seats must be a whole number between 1 and 60";
    }
    if (!isEdit && existingImages.length === 0 && newFiles.length === 0) {
      return "Please add at least one car photo";
    }
    for (const file of newFiles) {
      if (!/^image\/(jpeg|jpg|png|gif|webp|avif)$/.test(file.type)) {
        return "Only JPG, PNG, GIF, WEBP or AVIF images are allowed";
      }
      if (file.size > 5 * 1024 * 1024) return "Each image must be 5MB or smaller";
    }
    return "";
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    const validation = validate();
    if (validation) {
      setError(validation);
      return;
    }

    setLoading(true);
    setProgress(0);
    const onUploadProgress = (evt) => {
      if (evt.total) setProgress(Math.round((evt.loaded * 100) / evt.total));
    };

    try {
      let savedCar;

      if (!isEdit) {
        const fd = new FormData();
        ["car_name", "brand", "category", "location", "fuel_type", "transmission", "description"].forEach(
          (key) => {
            if (form[key]) fd.append(key, form[key]);
          }
        );
        fd.append("price_per_km", form.price_per_km);
        if (form.seats !== "") fd.append("seats", form.seats);
        fd.append("car_image", newFiles[0]);

        const res = await API.post("/cars/add", fd, { onUploadProgress });
        savedCar = res.data;

        const extras = newFiles.slice(1);
        if (extras.length > 0) {
          const fdExtra = new FormData();
          extras.forEach((file) => fdExtra.append("images", file));
          const more = await API.post(`/cars/${savedCar.id}/images`, fdExtra, { onUploadProgress });
          savedCar = more.data;
        }
      } else {
        const payload = {
          car_name: form.car_name,
          location: form.location,
          price_per_km: Number(form.price_per_km),
          brand: form.brand || null,
          category: form.category || null,
          fuel_type: form.fuel_type || null,
          transmission: form.transmission || null,
          description: form.description || null,
          seats: form.seats === "" ? null : Number(form.seats),
        };
        const res = await API.put(`/cars/${car.id}`, payload);
        savedCar = res.data;

        if (newFiles.length > 0) {
          const fd = new FormData();
          newFiles.forEach((file) => fd.append("images", file));
          const more = await API.post(`/cars/${savedCar.id}/images`, fd, { onUploadProgress });
          savedCar = more.data;
        }
      }

      if (onSaved) onSaved(savedCar);
    } catch (err) {
      setError(getErrorMessage(err, "Could not save the car. Please try again."));
    } finally {
      setLoading(false);
      setProgress(0);
    }
  };

  const uploading = loading && progress > 0 && progress < 100;

  return (
    <form onSubmit={handleSubmit} className="space-y-8" noValidate>
      {error && <Alert tone="error">{error}</Alert>}

      <section className="card p-6">
        <h2 className="font-display text-xl text-ink">Basic details</h2>
        <p className="mt-1 text-sm text-ink-500">How renters will see your car in search results.</p>

        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          <Field label="Car name / model" htmlFor="car_name" required className="sm:col-span-2">
            <Input
              id="car_name"
              value={form.car_name}
              onChange={set("car_name")}
              placeholder="e.g. Toyota Innova Crysta"
              maxLength={100}
              required
            />
          </Field>

          <Field label="Brand" htmlFor="brand">
            <Input id="brand" value={form.brand} onChange={set("brand")} placeholder="e.g. Toyota" maxLength={80} />
          </Field>

          <Field label="Category" htmlFor="category">
            <Select id="category" value={form.category} onChange={set("category")}>
              <option value="">Select category</option>
              {CAR_FIELDS.categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Location" htmlFor="location" required>
            <Input
              id="location"
              value={form.location}
              onChange={set("location")}
              placeholder="e.g. Mumbai"
              maxLength={100}
              required
            />
          </Field>

          <Field label="Price per km (₹)" htmlFor="price_per_km" required hint="Renters pay this rate × the trip distance.">
            <Input
              id="price_per_km"
              type="number"
              min="1"
              step="0.5"
              value={form.price_per_km}
              onChange={set("price_per_km")}
              placeholder="e.g. 15"
              required
            />
          </Field>
        </div>
      </section>

      <section className="card p-6">
        <h2 className="font-display text-xl text-ink">Specifications</h2>
        <p className="mt-1 text-sm text-ink-500">These help renters filter and choose with confidence.</p>

        <div className="mt-6 grid gap-5 sm:grid-cols-3">
          <Field label="Fuel type" htmlFor="fuel_type">
            <Select id="fuel_type" value={form.fuel_type} onChange={set("fuel_type")}>
              <option value="">Select fuel</option>
              {CAR_FIELDS.fuelTypes.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Transmission" htmlFor="transmission">
            <Select id="transmission" value={form.transmission} onChange={set("transmission")}>
              <option value="">Select transmission</option>
              {CAR_FIELDS.transmissions.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Seating capacity" htmlFor="seats">
            <Input
              id="seats"
              type="number"
              min="1"
              max="60"
              value={form.seats}
              onChange={set("seats")}
              placeholder="e.g. 5"
            />
          </Field>

          <Field label="Description" htmlFor="description" className="sm:col-span-3" hint="Condition, features, pickup instructions or anything a renter should know.">
            <Textarea
              id="description"
              rows={5}
              value={form.description}
              onChange={set("description")}
              placeholder="Tell renters about your car…"
              maxLength={3000}
            />
          </Field>
        </div>
      </section>

      <section className="card p-6">
        <h2 className="font-display text-xl text-ink">Photos</h2>
        <p className="mt-1 text-sm text-ink-500">
          First photo is the cover image. JPG, PNG, GIF, WEBP or AVIF, up to 5MB each, max 6 images.
        </p>

        {isEdit && existingImages.length > 0 && (
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {existingImages.map((url) => (
              <div key={url} className="group relative overflow-hidden rounded-xl border border-cream-300 bg-cream-100">
                <img src={getImageUrl(url)} alt="Car" className="h-28 w-full object-cover" />
                <button
                  type="button"
                  onClick={() => removeExistingImage(url)}
                  disabled={removing === url}
                  className="absolute right-2 top-2 rounded-full bg-white/95 p-1.5 text-brick shadow-sm transition hover:bg-brick hover:text-white disabled:opacity-50"
                  aria-label="Remove image"
                >
                  <Icon name={removing === url ? "refresh" : "trash"} className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}

        {previews.length > 0 && (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {previews.map((url, idx) => (
              <div key={url} className="relative overflow-hidden rounded-xl border border-dashed border-clay-200 bg-clay-50">
                <img src={url} alt={`New upload ${idx + 1}`} className="h-28 w-full object-cover" />
                <button
                  type="button"
                  onClick={() => removeNewFile(idx)}
                  className="absolute right-2 top-2 rounded-full bg-white/95 p-1.5 text-brick shadow-sm transition hover:bg-brick hover:text-white"
                  aria-label="Remove selected image"
                >
                  <Icon name="x" className="h-4 w-4" />
                </button>
                {idx === 0 && (
                  <span className="absolute bottom-2 left-2 rounded-full bg-ink/80 px-2 py-0.5 text-[10px] font-semibold text-white">
                    Cover
                  </span>
                )}
              </div>
            ))}
          </div>
        )}

        <label
          htmlFor="car-images"
          className="mt-5 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-cream-300 bg-cream-50 px-6 py-8 text-center transition hover:border-clay-400 hover:bg-clay-50"
        >
          <Icon name="image" className="h-7 w-7 text-clay-500" />
          <span className="mt-2 text-sm font-semibold text-ink">Click to add photos</span>
          <span className="mt-1 text-xs text-ink-400">You can select multiple files</span>
          <input
            id="car-images"
            type="file"
            accept="image/jpeg,image/png,image/gif,image/webp,image/avif"
            multiple
            className="sr-only"
            onChange={onPickFiles}
          />
        </label>

        {loading && (
          <div className="mt-5">
            <div className="h-2 w-full overflow-hidden rounded-full bg-cream-200">
              <div
                className="h-full rounded-full bg-clay-500 transition-all"
                style={{ width: `${uploading ? progress : loading ? 100 : 0}%` }}
              />
            </div>
            <p className="mt-2 text-xs text-ink-500">
              {uploading ? `Uploading… ${progress}%` : "Saving listing…"}
            </p>
          </div>
        )}
      </section>

      <div className="flex flex-wrap justify-end gap-3">
        <Button type="submit" variant="accent" loading={loading} icon={isEdit ? "check" : "plus"}>
          {isEdit ? "Save changes" : "Publish listing"}
        </Button>
      </div>
    </form>
  );
}
