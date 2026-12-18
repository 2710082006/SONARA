
import dotenv from "dotenv";
import mongoose from "mongoose";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Track from "./models/Track.js";

dotenv.config();

export const sampleTracks = [
  {
    title: "Neon Horizon",
    artist: "SONARA Demo",
    genre: "Synthwave",
    bpm: 120,
    camelotKey: "8A",
    energy: 0.72,
    valence: 0.65,
    audioUrl: "",
    coverUrl: "",
  },
  {
    title: "Midnight Drive",
    artist: "SONARA Demo",
    genre: "Electronic",
    bpm: 124,
    camelotKey: "9A",
    energy: 0.8,
    valence: 0.7,
    audioUrl: "",
    coverUrl: "",
  },
  {
    title: "Blue Moon",
    artist: "SONARA Demo",
    genre: "Ambient",
    bpm: 118,
    camelotKey: "8B",
    energy: 0.55,
    valence: 0.6,
    audioUrl: "",
    coverUrl: "",
  },
];

export async function seedTracks() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);

    await Track.deleteMany({ artist: "SONARA Demo" });
    await Track.insertMany(sampleTracks);

    console.log("Demo tracks inserted successfully!");
  } catch (error) {
    console.error("Seed failed:", error.message);
    process.exitCode = 1;
  } finally {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  }
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  await seedTracks();
}
