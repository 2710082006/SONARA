
import mongoose from "mongoose";
import Soundclash from "../models/Soundclash.js";
import SoundclashVote from "../models/SoundclashVote.js";
import Lounge from "../models/Lounge.js";

export async function finishSoundclash(soundclashId, io) {
  if (!mongoose.isValidObjectId(soundclashId)) {
    return null;
  }

  let battle = await Soundclash.findById(soundclashId);

  if (!battle || ["completed", "cancelled"].includes(battle.status)) {
    return battle;
  }

  if (
    battle.status === "active" &&
    battle.endsAt.getTime() > Date.now()
  ) {
    return battle;
  }

  // Only one process can claim an active battle.
  if (battle.status === "active") {
    battle = await Soundclash.findOneAndUpdate(
      {
        _id: soundclashId,
        status: "active",
        endsAt: { $lte: new Date() },
      },
      {
        $set: { status: "completing" },
      },
      { new: true }
    );

    if (!battle) {
      return Soundclash.findById(soundclashId);
    }
  }

  // Get vote counts.
  const results = await SoundclashVote.aggregate([
    {
      $match: {
        soundclashId: battle._id,
      },
    },
    {
      $group: {
        _id: "$trackId",
        votes: { $sum: 1 },
      },
    },
    {
      $sort: { votes: -1 },
    },
  ]);

  const highestVotes = results[0]?.votes || 0;

  const topTracks = results.filter(
    (item) =>
      item.votes === highestVotes && highestVotes > 0
  );

  // A tie has no automatic winner.
  const winnerTrack =
    topTracks.length === 1 ? topTracks[0]._id : null;

  // Update lounge queue.
  const lounge = await Lounge.findOneAndUpdate(
    {
      _id: battle.loungeId,
      status: "active",
    },
    winnerTrack
      ? { $addToSet: { queue: winnerTrack } }
      : { $set: {} },
    { new: true }
  );

  if (!lounge) {
    throw new Error(
      "Active lounge not found while finishing Soundclash."
    );
  }

  // Mark battle completed.
  await Soundclash.updateOne(
    {
      _id: battle._id,
      status: "completing",
    },
    {
      $set: {
        status: "completed",
        winnerTrack,
        completedAt: new Date(),
      },
    }
  );

  await lounge.populate("currentTrack");
  await lounge.populate("queue");

  const finalBattle = await Soundclash.findById(battle._id)
    .populate("candidateTracks")
    .populate("winnerTrack");

  const voteCounts = Object.fromEntries(
    results.map((item) => [
      String(item._id),
      item.votes,
    ])
  );

  // Socket.IO events.
  console.log("[Soundclash] Received IO:", io);
  console.log("[Soundclash] IO available:", Boolean(io));

  if (io) {
    const room = `lounge:${battle.loungeId}`;

    console.log("[Soundclash] Emitting events to:", room);

    io.to(room).emit("soundclash.completed", {
      soundclash: finalBattle,
      voteCounts,
      winnerTrack: finalBattle.winnerTrack,
      isTie: !winnerTrack,
    });

    io.to(room).emit("lounge.queue.update", {
      loungeId: String(lounge._id),
      currentTrack: lounge.currentTrack || null,
      queue: lounge.queue || [],
      reason: "soundclash_winner",
      updatedAt: new Date().toISOString(),
    });
  }

  return finalBattle;
}

export async function recoverExpiredSoundclashes(io) {
  const pendingBattles = await Soundclash.find({
    $or: [
      { status: "completing" },
      {
        status: "active",
        endsAt: { $lte: new Date() },
      },
    ],
  }).select("_id");

  for (const battle of pendingBattles) {
    try {
      await finishSoundclash(battle._id, io);
    } catch (error) {
      console.error(
        "Soundclash recovery error:",
        String(battle._id),
        error.message
      );
    }
  }
}
