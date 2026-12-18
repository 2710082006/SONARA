
import { io } from "socket.io-client";

const SOCKET_URL =
  import.meta.env.VITE_SOCKET_URL || "http://localhost:5000";
export const socket = io(SOCKET_URL, {
  autoConnect: false,
  withCredentials: true,
  transports: ["websocket", "polling"],
});

// Connect only when an access token is available.
export function connectSocket() {
  const token = localStorage.getItem("sonara_token");

  if (!token) {
    console.warn(
      "SONARA socket: access token not found. Please log in first."
    );
    return;
  }

  socket.auth = { token };

  if (!socket.connected) {
    socket.connect();
  }
}

// Disconnect when the user logs out.
export function disconnectSocket() {
  if (socket.connected || socket.active) {
    socket.disconnect();
  }
}

socket.on("connect", () => {
  console.log("🎧 SONARA socket connected:", socket.id);
});

socket.on("connect_error", (error) => {
  console.error(
    "SONARA socket connection failed:",
    error.message
  );
});

socket.on("disconnect", (reason) => {
  console.log("SONARA socket disconnected:", reason);
});
