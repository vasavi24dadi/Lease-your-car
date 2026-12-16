import React, { useEffect, useState } from "react";
import API, { getErrorMessage } from "../api/axios";
import { useAuth } from "../context/AuthContext";
import { Alert, Avatar, Badge, Button, Field, Input, PageHeader } from "./ui";
import { Icon } from "./icons";
import { formatDate } from "../lib/format";

export default function ProfilePage() {
  const { user, updateUser } = useAuth();

  const [profile, setProfile] = useState({ name: "", email: "", phone: "" });
  const [profileErrors, setProfileErrors] = useState({});
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMessage, setProfileMessage] = useState("");
  const [profileError, setProfileError] = useState("");

  const [passwords, setPasswords] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [passwordErrors, setPasswordErrors] = useState({});
  const [showPasswords, setShowPasswords] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState("");
  const [passwordError, setPasswordError] = useState("");

  useEffect(() => {
    if (user) {
      setProfile({
        name: user.name || "",
        email: user.email || "",
        phone: user.phone || "",
      });
    }
  }, [user]);

  const submitProfile = async (e) => {
    e.preventDefault();
    setProfileMessage("");
    setProfileError("");
    const errors = {};
    if (!profile.name.trim()) errors.name = "Name is required";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(profile.email.trim())) {
      errors.email = "Enter a valid email address";
    }
    if (!/^[+()\d][\d\s\-()]{6,19}$/.test(profile.phone.trim())) {
      errors.phone = "Enter a valid phone number";
    }
    setProfileErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSavingProfile(true);
    try {
      const res = await API.put("/auth/profile", {
        name: profile.name.trim(),
        email: profile.email.trim(),
        phone: profile.phone.trim(),
      });
      if (res.data.user) updateUser(res.data.user);
      setProfileMessage("Your profile has been updated.");
    } catch (err) {
      setProfileError(getErrorMessage(err, "Could not update your profile"));
    } finally {
      setSavingProfile(false);
    }
  };

  const submitPassword = async (e) => {
    e.preventDefault();
    setPasswordMessage("");
    setPasswordError("");
    const errors = {};
    if (!passwords.currentPassword) errors.currentPassword = "Enter your current password";
    if (passwords.newPassword.length < 8) {
      errors.newPassword = "New password must be at least 8 characters";
    }
    if (passwords.newPassword !== passwords.confirmPassword) {
      errors.confirmPassword = "Passwords do not match";
    }
    setPasswordErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSavingPassword(true);
    try {
      await API.put("/auth/password", {
        currentPassword: passwords.currentPassword,
        newPassword: passwords.newPassword,
      });
      setPasswords({ currentPassword: "", newPassword: "", confirmPassword: "" });
      setPasswordMessage("Your password has been changed.");
    } catch (err) {
      setPasswordError(getErrorMessage(err, "Could not change your password"));
    } finally {
      setSavingPassword(false);
    }
  };

  const inputType = showPasswords ? "text" : "password";

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Account"
        title="Profile & settings"
        description="Keep your contact details current so renters and owners can reach you."
      />

      <section className="card p-6">
        <div className="flex flex-wrap items-center gap-4">
          <Avatar name={user?.name} size="lg" />
          <div className="min-w-0">
            <p className="font-display text-2xl text-ink">{user?.name || "Your account"}</p>
            <p className="truncate text-sm text-ink-500">{user?.email}</p>
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <Badge tone={user?.role === "owner" ? "accent" : "info"} className="capitalize">
              <Icon name={user?.role === "owner" ? "car" : "user"} className="h-3.5 w-3.5" />
              {user?.role}
            </Badge>
            {user?.created_at && (
              <span className="chip">Member since {formatDate(user.created_at)}</span>
            )}
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={submitProfile} className="card p-6" noValidate>
          <h2 className="font-display text-xl text-ink">Personal details</h2>
          <p className="mt-1 text-sm text-ink-500">Used on bookings and in conversations.</p>

          {profileMessage && (
            <Alert tone="success" className="mt-5">
              {profileMessage}
            </Alert>
          )}
          {profileError && (
            <Alert tone="error" className="mt-5">
              {profileError}
            </Alert>
          )}

          <div className="mt-5 space-y-4">
            <Field label="Full name" htmlFor="profile-name" error={profileErrors.name} required>
              <Input
                id="profile-name"
                value={profile.name}
                onChange={(e) => setProfile((p) => ({ ...p, name: e.target.value }))}
                autoComplete="name"
                maxLength={100}
              />
            </Field>
            <Field label="Email address" htmlFor="profile-email" error={profileErrors.email} required>
              <Input
                id="profile-email"
                type="email"
                value={profile.email}
                onChange={(e) => setProfile((p) => ({ ...p, email: e.target.value }))}
                autoComplete="email"
              />
            </Field>
            <Field label="Phone number" htmlFor="profile-phone" error={profileErrors.phone} required>
              <Input
                id="profile-phone"
                type="tel"
                value={profile.phone}
                onChange={(e) => setProfile((p) => ({ ...p, phone: e.target.value }))}
                autoComplete="tel"
              />
            </Field>
          </div>

          <div className="mt-6 flex justify-end">
            <Button type="submit" variant="accent" loading={savingProfile} icon="check">
              Save changes
            </Button>
          </div>
        </form>

        <form onSubmit={submitPassword} className="card h-fit p-6" noValidate>
          <h2 className="font-display text-xl text-ink">Change password</h2>
          <p className="mt-1 text-sm text-ink-500">Use at least 8 characters for a strong password.</p>

          {passwordMessage && (
            <Alert tone="success" className="mt-5">
              {passwordMessage}
            </Alert>
          )}
          {passwordError && (
            <Alert tone="error" className="mt-5">
              {passwordError}
            </Alert>
          )}

          <div className="mt-5 space-y-4">
            <Field
              label="Current password"
              htmlFor="current-password"
              error={passwordErrors.currentPassword}
              required
            >
              <Input
                id="current-password"
                type={inputType}
                value={passwords.currentPassword}
                onChange={(e) => setPasswords((p) => ({ ...p, currentPassword: e.target.value }))}
                autoComplete="current-password"
              />
            </Field>
            <Field
              label="New password"
              htmlFor="new-password"
              error={passwordErrors.newPassword}
              required
            >
              <Input
                id="new-password"
                type={inputType}
                value={passwords.newPassword}
                onChange={(e) => setPasswords((p) => ({ ...p, newPassword: e.target.value }))}
                autoComplete="new-password"
              />
            </Field>
            <Field
              label="Confirm new password"
              htmlFor="confirm-password"
              error={passwordErrors.confirmPassword}
              required
            >
              <Input
                id="confirm-password"
                type={inputType}
                value={passwords.confirmPassword}
                onChange={(e) => setPasswords((p) => ({ ...p, confirmPassword: e.target.value }))}
                autoComplete="new-password"
              />
            </Field>

            <button
              type="button"
              onClick={() => setShowPasswords((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-500 transition hover:text-ink"
            >
              <Icon name={showPasswords ? "eyeOff" : "eye"} className="h-4 w-4" />
              {showPasswords ? "Hide passwords" : "Show passwords"}
            </button>
          </div>

          <div className="mt-6 flex justify-end">
            <Button type="submit" variant="primary" loading={savingPassword} icon="lock">
              Update password
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
