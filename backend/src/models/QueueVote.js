
import mongoose from "mongoose";

const queueVoteSchema = new mongoose.Schema(
  {
    loungeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Lounge",
      required: true,
      index: true,
    },
    trackId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Track",
      required: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true }
);

// One user can have only one vote per track in a lounge.
queueVoteSchema.index(
  { loungeId: 1, trackId: 1, userId: 1 },
  { unique: true }
);

const QueueVote = mongoose.model("QueueVote", queueVoteSchema);

export default QueueVote;
