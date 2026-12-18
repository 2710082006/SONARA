
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import Lounge from "../models/Lounge.js";
import LoungeMessage from "../models/LoungeMessage.js";

// ==========================================
// SOCKET JWT AUTHENTICATION
// ==========================================

export function registerSocketAuthentication(io) {
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;

      if (!token) {
        return next(new Error("Authentication required."));
      }

      if (!process.env.JWT_ACCESS_SECRET) {
        console.error("JWT_ACCESS_SECRET is missing.");
        return next(
          new Error("Server authentication is not configured.")
        );
      }

      const decoded = jwt.verify(
        token,
        process.env.JWT_ACCESS_SECRET
      );

      if (!decoded.sub) {
        return next(new Error("Invalid access token."));
      }

      const user = await User.findById(decoded.sub).select(
        "_id username email role"
      );

      if (!user) {
        return next(new Error("User not found."));
      }

      socket.user = {
        id: user._id.toString(),
        username: user.username,
        email: user.email,
        role: user.role,
      };

      socket.data.user = socket.user;

      next();
    } catch (error) {
      if (
        error.name === "TokenExpiredError" ||
        error.name === "JsonWebTokenError" ||
        error.name === "NotBeforeError"
      ) {
        return next(
          new Error("Invalid or expired access token.")
        );
      }

      console.error(
        "Socket authentication error:",
        error.message
      );

      return next(
        new Error("Socket authentication failed.")
      );
    }
  });
}

// ==========================================
// LOUNGE PRESENCE
// ==========================================

export async function broadcastLoungePresence(
  io,
  loungeId,
  excludedSocketId = null
) {
  const roomName = `lounge:${loungeId}`;
  const roomSockets = await io.in(roomName).fetchSockets();

  const uniqueUsers = new Map();

  for (const roomSocket of roomSockets) {
    if (roomSocket.id === excludedSocketId) continue;

    const user = roomSocket.data?.user;

    if (!user?.id) continue;

    uniqueUsers.set(String(user.id), {
      userId: String(user.id),
      username: user.username || "Listener",
    });
  }

  const participants = [...uniqueUsers.values()].sort(
    (a, b) => a.username.localeCompare(b.username)
  );

  io.to(roomName).emit("lounge.presence.update", {
    loungeId: String(loungeId),
    participants,
    onlineCount: participants.length,
    updatedAt: new Date().toISOString(),
  });
}

// ==========================================
// SOCKET EVENT HANDLERS
// ==========================================

export function registerSocketEvents(io) {
  io.on("connection", (socket) => {
    console.log(
      `🎧 SONARA socket connected: ${socket.user.username} (${socket.id})`
    );

    // --------------------------------------
    // JOIN LOUNGE
    // --------------------------------------

    socket.on("lounge:join", async (loungeId, callback) => {
      try {
        if (
          typeof loungeId !== "string" ||
          !/^[a-fA-F0-9]{24}$/.test(loungeId)
        ) {
          return callback?.({
            success: false,
            message: "Invalid lounge ID.",
          });
        }

        const lounge = await Lounge.findById(loungeId).select(
          "participants status"
        );

        if (!lounge || lounge.status !== "active") {
          return callback?.({
            success: false,
            message: "Active lounge not found.",
          });
        }

        const isParticipant = lounge.participants.some(
          (participant) =>
            String(participant.userId) === String(socket.user.id)
        );

        if (!isParticipant) {
          return callback?.({
            success: false,
            message: "Join the lounge through the API first.",
          });
        }

        const roomName = `lounge:${loungeId}`;
        const alreadyInRoom = socket.rooms.has(roomName);

        await socket.join(roomName);

        if (!alreadyInRoom) {
          await broadcastLoungePresence(io, loungeId);
        }

        return callback?.({
          success: true,
          message: "Joined lounge room.",
          loungeId,
        });
      } catch (error) {
        console.error(
          "Lounge socket join error:",
          error.message
        );

        return callback?.({
          success: false,
          message: "Could not join lounge room.",
        });
      }
    });

    // --------------------------------------
    // SEND LOUNGE CHAT MESSAGE
    // --------------------------------------

    socket.on(
      "lounge:chat:send",
      async (payload, callback) => {
        try {
          const loungeId = payload?.loungeId;

          const message =
            typeof payload?.message === "string"
              ? payload.message.trim()
              : "";

          if (
            typeof loungeId !== "string" ||
            !/^[a-fA-F0-9]{24}$/.test(loungeId)
          ) {
            return callback?.({
              success: false,
              message: "Invalid lounge ID.",
            });
          }

          if (!message || message.length > 1000) {
            return callback?.({
              success: false,
              message: "Message must contain 1–1000 characters.",
            });
          }

          const roomName = `lounge:${loungeId}`;

          const lounge = await Lounge.findById(loungeId).select(
            "participants status"
          );

          if (!lounge || lounge.status !== "active") {
            return callback?.({
              success: false,
              message: "This lounge is no longer active.",
            });
          }

          const isParticipant = lounge.participants.some(
            (participant) =>
              String(participant.userId) ===
              String(socket.user.id)
          );

          if (!isParticipant) {
            return callback?.({
              success: false,
              message: "You are not a participant in this lounge.",
            });
          }

          // Automatically join a valid participant to the room.
          if (!socket.rooms.has(roomName)) {
            await socket.join(roomName);
            await broadcastLoungePresence(io, loungeId);
          }

          const savedMessage = await LoungeMessage.create({
            loungeId,
            senderId: socket.user.id,
            senderName: socket.user.username || "Listener",
            message,
          });

          const chatMessage = {
            _id: String(savedMessage._id),
            loungeId: String(savedMessage.loungeId),
            senderId: String(savedMessage.senderId),
            senderName: savedMessage.senderName,
            message: savedMessage.message,
            createdAt: savedMessage.createdAt,
          };

          io.to(roomName).emit(
            "lounge.chat.message",
            chatMessage
          );

          return callback?.({ success: true });
        } catch (error) {
          console.error(
            "Lounge chat send error:",
            error.message
          );

          return callback?.({
            success: false,
            message: "Could not send your message.",
          });
        }
      }
    );

    // --------------------------------------
    // LEAVE LOUNGE
    // --------------------------------------

    socket.on("lounge:leave", async (loungeId) => {
      if (
        typeof loungeId !== "string" ||
        !/^[a-fA-F0-9]{24}$/.test(loungeId)
      ) {
        return;
      }

      const roomName = `lounge:${loungeId}`;

      await socket.leave(roomName);
      await broadcastLoungePresence(io, loungeId);
    });

    // --------------------------------------
    // DISCONNECT PRESENCE CLEANUP
    // --------------------------------------

    socket.on("disconnecting", async () => {
      const loungeIds = [...socket.rooms]
        .filter((roomName) =>
          roomName.startsWith("lounge:")
        )
        .map((roomName) =>
          roomName.slice("lounge:".length)
        );

      for (const loungeId of loungeIds) {
        try {
          await broadcastLoungePresence(
            io,
            loungeId,
            socket.id
          );
        } catch (error) {
          console.error(
            "Lounge disconnect presence error:",
            error.message
          );
        }
      }
    });
  });
}

// ==========================================
// REGISTER ALL SOCKET HANDLERS
// ==========================================

export function registerSocketHandlers(io) {
  registerSocketAuthentication(io);
  registerSocketEvents(io);
}
