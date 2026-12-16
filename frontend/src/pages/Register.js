import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { getErrorMessage } from "../api/axios";
import { useAuth } from "../context/AuthContext";
import { Alert, Button, Field, Input } from "../components/ui";
import { Icon } from "../components/icons";
import { cn } from "../lib/format";

export default function Register() {
  const { register, user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const initialRole = searchParams.get("role") === "owner" ? "owner" : "customer";
  const [role, setRole] = useState(initialRole);
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
  });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    if (user) navigate(user.role === "owner" ? "/owner" : "/dashboard", { replace: true });
  }, [user, navigate]);

  const set = (key) => (e) => setForm((prev) => ({ ...prev, [key]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    const next = {};
    if (!form.name.trim()) next.name = "Full name is required";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim())) next.email = "Enter a valid email address";
    if (!/^[+()\d][\d\s\-()]{6,19}$/.test(form.phone.trim())) next.phone = "Enter a valid phone number";
    if (form.password.length < 8) next.password = "Password must be at least 8 characters";
    if (form.password !== form.confirmPassword) next.confirmPassword = "Passwords do not match";
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setLoading(true);
    try {
      const nextUser = await register({
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        password: form.password,
        role,
      });
      navigate(nextUser.role === "owner" ? "/owner" : "/dashboard", { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, "Registration failed. Please try again."));
    } finally {
      setLoading(false);
    }
  };

  const roles = [
    {
      key: "customer",
      icon: "search",
      title: "I want to rent a car",
      text: "Browse listings, book a car and manage your trips.",
    },
    {
      key: "owner",
      icon: "car",
      title: "I want to list my car",
      text: "Publish your car, approve bookings and earn.",
    },
  ];

  return (
    <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[1fr_1.15fr] lg:items-start lg:px-8 lg:py-16">
      <div className="lg:sticky lg:top-28">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-clay-500">Get started</p>
        <h1 className="mt-3 font-display text-4xl leading-tight text-ink sm:text-5xl">
          Join a community that shares the road.
        </h1>
        <p className="mt-4 max-w-md text-base leading-7 text-ink-500">
          Create a free account as a renter or a car owner. Each account has one role, so choose what
          fits you best today.
        </p>

        <div className="mt-8 space-y-3">
          {roles.map((r) => (
            <button
              key={r.key}
              type="button"
              onClick={() => setRole(r.key)}
              aria-pressed={role === r.key}
              className={cn(
                "flex w-full items-start gap-4 rounded-2xl border p-4 text-left transition",
                role === r.key
                  ? "border-clay-500 bg-clay-50 shadow-card"
                  : "border-cream-300 bg-white hover:border-ink-300"
              )}
            >
              <span
                className={cn(
                  "inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl",
                  role === r.key ? "bg-clay-500 text-white" : "bg-cream-200 text-ink-500"
                )}
              >
                <Icon name={r.icon} className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-ink">{r.title}</span>
                <span className="mt-0.5 block text-sm text-ink-500">{r.text}</span>
              </span>
              <span
                className={cn(
                  "mt-1 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border",
                  role === r.key ? "border-clay-500 bg-clay-500 text-white" : "border-cream-400"
                )}
              >
                {role === r.key && <Icon name="check" className="h-3 w-3" />}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="card p-7 sm:p-9">
        <h2 className="font-display text-2xl text-ink">
          Create your {role === "owner" ? "owner" : "customer"} account
        </h2>
        <p className="mt-1.5 text-sm text-ink-500">
          {role === "owner"
            ? "List your cars and start receiving booking requests."
            : "Find your next car and book it in minutes."}
        </p>

        {error && (
          <Alert tone="error" className="mt-5">
            {error}
          </Alert>
        )}

        <form onSubmit={submit} className="mt-6 space-y-5" noValidate>
          <Field label="Full name" htmlFor="reg-name" error={errors.name} required>
            <Input
              id="reg-name"
              value={form.name}
              onChange={set("name")}
              placeholder="e.g. Ananya Sharma"
              autoComplete="name"
              maxLength={100}
              autoFocus
            />
          </Field>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Email address" htmlFor="reg-email" error={errors.email} required>
              <Input
                id="reg-email"
                type="email"
                value={form.email}
                onChange={set("email")}
                placeholder="you@example.com"
                autoComplete="email"
              />
            </Field>

            <Field label="Phone number" htmlFor="reg-phone" error={errors.phone} required>
              <Input
                id="reg-phone"
                type="tel"
                value={form.phone}
                onChange={set("phone")}
                placeholder="+91 98765 43210"
                autoComplete="tel"
              />
            </Field>
          </div>

          <Field
            label="Password"
            htmlFor="reg-password"
            error={errors.password}
            hint="At least 8 characters."
            required
          >
            <div className="relative">
              <Input
                id="reg-password"
                type={showPassword ? "text" : "password"}
                value={form.password}
                onChange={set("password")}
                placeholder="Create a password"
                autoComplete="new-password"
                className="pr-12"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-ink-400 transition hover:text-ink"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                <Icon name={showPassword ? "eyeOff" : "eye"} className="h-[18px] w-[18px]" />
              </button>
            </div>
          </Field>

          <Field label="Confirm password" htmlFor="reg-confirm" error={errors.confirmPassword} required>
            <Input
              id="reg-confirm"
              type={showPassword ? "text" : "password"}
              value={form.confirmPassword}
              onChange={set("confirmPassword")}
              placeholder="Repeat your password"
              autoComplete="new-password"
            />
          </Field>

          <Button type="submit" variant="accent" loading={loading} className="w-full">
            Create {role} account
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-ink-500">
          Already have an account?{" "}
          <Link to="/login" className="font-semibold text-clay-600 hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
