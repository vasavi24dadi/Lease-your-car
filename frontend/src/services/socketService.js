import { io } from "socket.io-client";
import { SERVER_URL } from "../api/axios";

/**
 * Single shared Socket.IO connection authenticated with the JWT.
 * The server verifies the token and joins the user's private room, so the
 * client never has to (and cannot) claim another user's id.
 */
let socket = null;
let socketToken = null;

export const initializeSocket = (token) => {
  if (!token) return null;
  if (socket && socketToken === token) return socket;

  if (socket) {
    socket.removeAllListeners();
    socket.disconnect();
    socket = null;
  }

  socket = io(SERVER_URL || window.location.origin, {
    auth: { token },
    reconnection: true,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
    reconnectionAttempts: 10,
  });

  socket.on("connect", () => {
    if (process.env.NODE_ENV !== "production") {
      console.debug("[socket] connected");
    }
  });

  socket.on("connect_error", (err) => {
    if (process.env.NODE_ENV !== "production") {
      console.debug("[socket] connection error:", err.message);
    }
  });

  socketToken = token;
  return socket;
};

export const getSocket = () => socket;

export const closeSocket = () => {
  if (socket) {
    socket.removeAllListeners();
    socket.disconnect();
    socket = null;
    socketToken = null;
  }
};

/** Event names emitted by the backend. */
export const SOCKET_EVENTS = {
  NEW_BOOKING: "new-booking",
  BOOKING_APPROVED: "booking-approved",
  BOOKING_REJECTED: "booking-rejected",
  BOOKING_CANCELLED: "booking-cancelled",
  BOOKING_COMPLETED: "booking-completed",
  NEW_MESSAGE: "new-message",
  NOTIFICATION: "notification",
};

/** Legacy helper exports kept for backward compatibility. */
export const onNewBooking = (cb) => socket?.on(SOCKET_EVENTS.NEW_BOOKING, cb);
export const offNewBooking = () => socket?.off(SOCKET_EVENTS.NEW_BOOKING);
export const onBookingApproved = (cb) => socket?.on(SOCKET_EVENTS.BOOKING_APPROVED, cb);
export const offBookingApproved = () => socket?.off(SOCKET_EVENTS.BOOKING_APPROVED);
export const onBookingRejected = (cb) => socket?.on(SOCKET_EVENTS.BOOKING_REJECTED, cb);
export const offBookingRejected = () => socket?.off(SOCKET_EVENTS.BOOKING_REJECTED);
