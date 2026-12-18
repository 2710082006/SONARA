
import express from "express";
import cors from "cors";
import helmet from "helmet";
import dotenv from "dotenv";
import mongoose from "mongoose";
import { createServer } from "node:http";
import { Server } from "socket.io";
import cookieParser from "cookie-parser";

import { connectDB } from "./config/db.js";
import { recoverExpiredSoundclashes } from "./services/soundclashService.js";
import { registerSocketHandlers } from "./socket/socketHandlers.js";

import trackRoutes from "./routes/trackRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import loungeRoutes from "./routes/loungeRoutes.js";
import playlistRoutes from "./routes/playlistRoutes.js";
import userMusicRoutes from "./routes/userMusicRoutes.js";
import adminTrackRoutes from "./routes/adminTrackRoutes.js";

dotenv.config();

const app = express();
const httpServer = createServer(app);

const CLIENT_URL =
  process.env.CLIENT_URL || "http://localhost:5173";

// ==========================================
// MIDDLEWARE
// ==========================================

app.use(helmet());

app.use(
  cors({
    origin: CLIENT_URL,
    credentials: true,
  })
);

app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());

// ==========================================
// SOCKET.IO SETUP
// ==========================================

const io = new Server(httpServer, {
  cors: {
    origin: CLIENT_URL,
    credentials: true,
  },
});

// Make Socket.IO available to API controllers.
app.set("io", io);

// Register JWT authentication and lounge socket events.
registerSocketHandlers(io);

// ==========================================
// HEALTH CHECK
// ==========================================

app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "SONARA API is running",
    database:
      mongoose.connection.readyState === 1
        ? "connected"
        : "disconnected",
    sockets: io.engine.clientsCount,
  });
});

// ==========================================
// API ROUTES
// ==========================================

app.use("/api/v1/tracks", trackRoutes);
app.use("/api/v1/admin/tracks", adminTrackRoutes);
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/lounges", loungeRoutes);
app.use("/api/v1/playlists", playlistRoutes);
app.use("/api/v1/user-music", userMusicRoutes);

// ==========================================
// SERVER STARTUP
// ==========================================

const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    await connectDB();

    // Recover unfinished/expired Soundclashes after startup.
    await recoverExpiredSoundclashes(io);

    let recoveryInProgress = false;

    const soundclashRecoveryTimer = setInterval(async () => {
      if (recoveryInProgress) return;

      recoveryInProgress = true;

      try {
        await recoverExpiredSoundclashes(io);
      } catch (error) {
        console.error(
          "Soundclash timer error:",
          error.message
        );
      } finally {
        recoveryInProgress = false;
      }
    }, 2000);

    soundclashRecoveryTimer.unref();

    httpServer.listen(PORT, () => {
      console.log(
        `🎵 SONARA API running on http://localhost:${PORT}`
      );

      console.log(
        "🔐 Socket.IO JWT authentication enabled"
      );
    });
  } catch (error) {
    console.error(
      "Server startup failed. Check MongoDB and .env.",
      error.message
    );

    process.exit(1);
  }
}

startServer();
