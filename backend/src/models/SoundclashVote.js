
import mongoose from "mongoose";

const soundclashVoteSchema = new mongoose.Schema(
  {
    soundclashId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Soundclash",
      required: true,
    },
    loungeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Lounge",
      required: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    trackId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Track",
      required: true,
    },
  },
  { timestamps: true }
);

// One vote per member per Soundclash.
soundclashVoteSchema.index(
  { soundclashId: 1, userId: 1 },
  { unique: true }
);

export default mongoose.model(
  "SoundclashVote",
  soundclashVoteSchema
);
