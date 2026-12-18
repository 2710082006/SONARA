
import mongoose from "mongoose";

export const camelotKeys = [
  "1A", "2A", "3A", "4A", "5A", "6A",
  "7A", "8A", "9A", "10A", "11A", "12A",
  "1B", "2B", "3B", "4B", "5B", "6B",
  "7B", "8B", "9B", "10B", "11B", "12B",
];

const trackSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },
    artist: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },
    audioUrl: {
      type: String,
      default: "",
    },
    audioPublicId: {
      type: String,
      default: "",
    },
    coverUrl: {
      type: String,
      default: "",
    },
    coverPublicId: {
      type: String,
      default: "",
    },
    genre: {
      type: String,
      default: "Electronic",
      trim: true,
      maxlength: 80,
    },
    bpm: {
      type: Number,
      required: true,
      min: 1,
      max: 300,
    },
    camelotKey: {
      type: String,
      required: true,
      enum: camelotKeys,
    },
    energy: {
      type: Number,
      required: true,
      min: 0,
      max: 1,
    },
    valence: {
      type: Number,
      required: true,
      min: 0,
      max: 1,
    },
  },
  { timestamps: true }
);

export default mongoose.model("Track", trackSchema);
