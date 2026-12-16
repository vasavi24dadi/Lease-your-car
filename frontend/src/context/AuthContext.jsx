import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from "react";
import API from "../api/axios";
import { initializeSocket, closeSocket } from "../services/socketService";

const AuthContext = createContext(null);

const STORAGE_KEYS = ["token", "userId", "userRole", "user"];

const clearStorage = () => {
  STORAGE_KEYS.forEach((key) => localStorage.removeItem(key));
};

const persistSession = (token, user) => {
  localStorage.setItem("token", token);
  localStorage.setItem("userId", String(user.id));
  localStorage.setItem("userRole", user.role);
  localStorage.setItem("user", JSON.stringify(user));
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem("token"));
  const [initializing, setInitializing] = useState(true);
  const [socket, setSocket] = useState(null);

  // Validate any stored session once on boot.
  useEffect(() => {
    let cancelled = false;

    const boot = async () => {
      const storedToken = localStorage.getItem("token");
      if (!storedToken) {
        setInitializing(false);
        return;
      }

      try {
        const res = await API.get("/auth/me");
        if (cancelled) return;
        setToken(storedToken);
        setUser(res.data.user);
        persistSession(storedToken, res.data.user);
      } catch (err) {
        if (cancelled) return;
        if (err.response?.status === 401) {
          clearStorage();
          setToken(null);
          setUser(null);
        } else {
          // Backend unreachable: keep the cached profile so the UI can render.
          try {
            const cached = JSON.parse(localStorage.getItem("user") || "null");
            if (cached) setUser(cached);
          } catch (_e) {
            /* ignore corrupt cache */
          }
        }
      } finally {
        if (!cancelled) setInitializing(false);
      }
    };

    boot();
    return () => {
      cancelled = true;
    };
  }, []);

  // Global handling for expired / invalid tokens.
  useEffect(() => {
    const onExpired = () => {
      clearStorage();
      setToken(null);
      setUser(null);
      closeSocket();
    };
    window.addEventListener("auth:expired", onExpired);
    return () => window.removeEventListener("auth:expired", onExpired);
  }, []);

  // Keep exactly one Socket.IO connection for the signed-in user.
  useEffect(() => {
    if (token) {
      const s = initializeSocket(token);
      setSocket(s);
    } else {
      closeSocket();
      setSocket(null);
    }
    return () => {
      // Socket lifecycle is managed by token changes, not by unmounts.
    };
  }, [token]);

  const login = useCallback(async (email, password) => {
    const res = await API.post("/auth/login", { email, password });
    const { token: newToken, user: apiUser, userId, role } = res.data;
    const nextUser = apiUser || { id: userId, role };
    persistSession(newToken, nextUser);
    setToken(newToken);
    setUser(nextUser);
    return nextUser;
  }, []);

  const register = useCallback(async (payload) => {
    const res = await API.post("/auth/register", payload);
    const { token: newToken, user: apiUser, userId, role } = res.data;
    const nextUser = apiUser || { id: userId, role };
    persistSession(newToken, nextUser);
    setToken(newToken);
    setUser(nextUser);
    return nextUser;
  }, []);

  const logout = useCallback(() => {
    clearStorage();
    closeSocket();
    setToken(null);
    setUser(null);
  }, []);

  const updateUser = useCallback((partial) => {
    setUser((prev) => {
      if (!prev) return prev;
      const next = { ...prev, ...partial };
      localStorage.setItem("user", JSON.stringify(next));
      if (next.role) localStorage.setItem("userRole", next.role);
      return next;
    });
  }, []);

  const value = useMemo(
    () => ({
      user,
      token,
      socket,
      initializing,
      isAuthenticated: Boolean(user),
      isOwner: user?.role === "owner",
      isCustomer: user?.role === "customer",
      login,
      register,
      logout,
      updateUser,
    }),
    [user, token, socket, initializing, login, register, logout, updateUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}

export default AuthContext;
