
import mongoose from "mongoose";
import { randomBytes } from "node:crypto";

const loungeSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 60,
    },
    inviteCode: {
      type: String,
      unique: true,
      index: true,
      default: () => randomBytes(4).toString("hex").toUpperCase(),
    },
    hostId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    participants: [
      {
        userId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
          required: true,
        },
        role: {
          type: String,
          enum: ["Host", "Co-DJ", "Listener"],
          default: "Listener",
        },
        joinedAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],
    status: {
      type: String,
      enum: ["active", "ended"],
      default: "active",
    },
    currentTrack: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Track",
      default: null,
    },
    queue: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Track",
      },
    ],
  },
  { timestamps: true }
);

export default mongoose.model("Lounge", loungeSchema);
