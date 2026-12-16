import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { getErrorMessage } from "../api/axios";
import { useAuth } from "../context/AuthContext";
import { Alert, Button, Field, Input } from "../components/ui";
import { Icon } from "../components/icons";

export default function Login() {
  const { login, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [form, setForm] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const redirectFor = (role) => (role === "owner" ? "/owner" : "/dashboard");
  const from = location.state?.from?.pathname;

  // Already signed in? Send straight to the right place.
  useEffect(() => {
    if (user) {
      const safeFrom = from && from !== "/login" && from !== "/register" ? from : redirectFor(user.role);
      navigate(safeFrom, { replace: true });
    }
  }, [user, from, navigate]);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    const nextErrors = {};
    if (!form.email.trim()) nextErrors.email = "Email is required";
    if (!form.password) nextErrors.password = "Password is required";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setLoading(true);
    try {
      const nextUser = await login(form.email.trim(), form.password);
      const isRoleAllowed =
        !from ||
        (nextUser.role === "owner" ? from.startsWith("/owner") : from.startsWith("/dashboard") || from.startsWith("/cars"));
      navigate(isRoleAllowed && from ? from : redirectFor(nextUser.role), { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, "Sign in failed. Please check your details."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-2 lg:items-center lg:px-8 lg:py-20">
      <div className="hidden lg:block">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-clay-500">Welcome back</p>
        <h1 className="mt-3 font-display text-5xl leading-tight text-ink">
          Your next drive is
          <br />
          closer than you think.
        </h1>
        <p className="mt-5 max-w-md text-base leading-7 text-ink-500">
          Sign in to manage bookings, message owners directly and keep track of your favourite cars.
        </p>
        <div className="mt-10 space-y-4">
          {[
            { icon: "shield", title: "Trusted owners", text: "Every listing is managed by a verified account." },
            { icon: "message", title: "Talk directly", text: "Coordinate pickup and details inside the app." },
            { icon: "calendar", title: "Simple bookings", text: "Clear per-km pricing with instant requests." },
          ].map((item) => (
            <div key={item.title} className="flex items-start gap-3">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-clay-100 text-clay-600">
                <Icon name={item.icon} className="h-5 w-5" />
              </span>
              <div>
                <p className="font-semibold text-ink">{item.title}</p>
                <p className="text-sm text-ink-500">{item.text}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="card mx-auto w-full max-w-md p-7 sm:p-9">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-clay-500">Sign in</p>
        <h2 className="mt-2 font-display text-3xl text-ink">Welcome back</h2>
        <p className="mt-2 text-sm text-ink-500">Enter your details to access your dashboard.</p>

        {error && (
          <Alert tone="error" className="mt-5">
            {error}
          </Alert>
        )}

        <form onSubmit={submit} className="mt-6 space-y-5" noValidate>
          <Field label="Email address" htmlFor="login-email" error={errors.email} required>
            <Input
              id="login-email"
              type="email"
              value={form.email}
              onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
              placeholder="you@example.com"
              autoComplete="email"
              autoFocus
            />
          </Field>

          <Field label="Password" htmlFor="login-password" error={errors.password} required>
            <div className="relative">
              <Input
                id="login-password"
                type={showPassword ? "text" : "password"}
                value={form.password}
                onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
                placeholder="Enter your password"
                autoComplete="current-password"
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

          <Button type="submit" variant="accent" loading={loading} className="w-full">
            Sign in
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-ink-500">
          New to LeaseYourCar?{" "}
          <Link to="/register" className="font-semibold text-clay-600 hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
