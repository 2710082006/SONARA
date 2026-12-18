
import mongoose from "mongoose";

const soundclashSchema = new mongoose.Schema(
  {
    loungeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Lounge",
      required: true,
      index: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    candidateTracks: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Track",
        required: true,
      },
    ],
    status: {
      type: String,
      enum: ["active", "completed", "cancelled"],
      default: "active",
      index: true,
    },
    durationSeconds: {
      type: Number,
      default: 60,
      min: 10,
    },
    startsAt: {
      type: Date,
      required: true,
    },
    endsAt: {
      type: Date,
      required: true,
      index: true,
    },
    winnerTrack: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Track",
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

soundclashSchema.index({ loungeId: 1, status: 1 });

export default mongoose.model("Soundclash", soundclashSchema);
