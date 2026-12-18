
import { socket } from "./socket";

export function joinLoungeRoom(loungeId) {
  return new Promise((resolve, reject) => {
    if (!socket.connected) {
      reject(new Error("Socket is not connected. Please log in again."));
      return;
    }

    socket.emit("lounge:join", loungeId, (response) => {
      if (!response?.success) {
        reject(
          new Error(response?.message || "Could not join lounge.")
        );
        return;
      }

      resolve(response);
    });
  });
}

export function leaveLoungeRoom(loungeId) {
  if (socket.connected && loungeId) {
    socket.emit("lounge:leave", loungeId);
  }
}
