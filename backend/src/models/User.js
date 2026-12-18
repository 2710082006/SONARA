
import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 30,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    role: {
      type: String,
      enum: ["Listener", "Co-DJ", "Host", "Admin"],
      default: "Listener",
    },
    refreshTokenHash: {
      type: String,
      select: false,
      default: null,
    },
    recentlyPlayed: [
  {
    track: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Track",
      required: true,
    },
    playedAt: {
      type: Date,
      default: Date.now,
    },
  },
],

trackFeedback: [
  {
    track: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Track",
      required: true,
    },
    rating: {
      type: String,
      enum: ["like", "dislike"],
      required: true,
    },
  },
],
  },
  { timestamps: true }
);

export default mongoose.model("User", userSchema);
