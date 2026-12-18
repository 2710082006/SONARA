
import mongoose from "mongoose";
import Soundclash from "../models/Soundclash.js";
import SoundclashVote from "../models/SoundclashVote.js";
import Lounge from "../models/Lounge.js";
import Track from "../models/Track.js";
import { finishSoundclash } from "../services/soundclashService.js";

function isParticipant(lounge, userId) {
  return lounge.participants.some(
    (item) => String(item.userId) === String(userId)
  );
}

function canManage(lounge, userId) {
  const participant = lounge.participants.find(
    (item) => String(item.userId) === String(userId)
  );

  return (
    participant &&
    ["Host", "Co-DJ"].includes(participant.role)
  );
}

// POST: Create a Soundclash
export async function createSoundclash(req, res) {
  try {
    const { loungeId } = req.params;
    const { trackIds, durationSeconds = 60 } = req.body;

    if (!mongoose.isValidObjectId(loungeId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid lounge ID.",
      });
    }

    if (
      !Array.isArray(trackIds) ||
      trackIds.length < 2 ||
      trackIds.length > 4 ||
      trackIds.some((id) => !mongoose.isValidObjectId(id)) ||
      new Set(trackIds.map(String)).size !== trackIds.length
    ) {
      return res.status(400).json({
        success: false,
        message: "Select 2–4 unique valid tracks.",
      });
    }

    if (
      !Number.isInteger(durationSeconds) ||
      durationSeconds < 10 ||
      durationSeconds > 300
    ) {
      return res.status(400).json({
        success: false,
        message: "Duration must be between 10 and 300 seconds.",
      });
    }

    const lounge = await Lounge.findById(loungeId);

    if (!lounge || lounge.status !== "active") {
      return res.status(404).json({
        success: false,
        message: "Active lounge not found.",
      });
    }

    if (!canManage(lounge, req.user.id)) {
      return res.status(403).json({
        success: false,
        message: "Only Host or Co-DJ can start a Soundclash.",
      });
    }

    const existing = await Soundclash.findOne({
      loungeId,
      status: { $in: ["active", "completing"] },
    });

    if (existing) {
      return res.status(409).json({
        success: false,
        message: "A Soundclash is already active.",
      });
    }

    const tracks = await Track.find({
      _id: { $in: trackIds },
    }).select("_id");

    if (tracks.length !== trackIds.length) {
      return res.status(404).json({
        success: false,
        message: "One or more tracks were not found.",
      });
    }

    const startsAt = new Date();
    const endsAt = new Date(
      startsAt.getTime() + durationSeconds * 1000
    );

    const soundclash = await Soundclash.create({
      loungeId,
      createdBy: req.user.id,
      candidateTracks: trackIds,
      durationSeconds,
      startsAt,
      endsAt,
    });

    const populated = await Soundclash.findById(soundclash._id)
      .populate("candidateTracks");

    req.app.get("io")
      ?.to(`lounge:${loungeId}`)
      .emit("soundclash.started", { soundclash: populated });

    return res.status(201).json({
      success: true,
      soundclash: populated,
    });
  } catch (error) {
    console.error("Create Soundclash error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Could not create Soundclash.",
    });
  }
}

// GET: Current Soundclash
export async function getSoundclash(req, res) {
  try {
    const { loungeId } = req.params;

    if (!mongoose.isValidObjectId(loungeId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid lounge ID.",
      });
    }

    const lounge = await Lounge.findById(loungeId);

    if (!lounge || !isParticipant(lounge, req.user.id)) {
      return res.status(403).json({
        success: false,
        message: "You are not a participant in this lounge.",
      });
    }

    let soundclash = await Soundclash.findOne({
      loungeId,
    })
      .sort({ createdAt: -1 })
      .populate("candidateTracks")
      .populate("winnerTrack");

    if (
      soundclash &&
      soundclash.status === "active" &&
      soundclash.endsAt <= new Date()
    ) {
      soundclash = await finishSoundclash(
        soundclash._id,
        req.app.get("io")
      );
    }

    if (!soundclash) {
      return res.status(200).json({
        success: true,
        soundclash: null,
        voteCounts: {},
        myVote: null,
      });
    }

    const votes = await SoundclashVote.aggregate([
      { $match: { soundclashId: soundclash._id } },
      {
        $group: {
          _id: "$trackId",
          count: { $sum: 1 },
        },
      },
    ]);

    const voteCounts = Object.fromEntries(
      votes.map((item) => [String(item._id), item.count])
    );

    const myVote = await SoundclashVote.findOne({
      soundclashId: soundclash._id,
      userId: req.user.id,
    }).select("trackId");

    return res.status(200).json({
      success: true,
      soundclash,
      voteCounts,
      myVote: myVote?.trackId || null,
    });
  } catch (error) {
    console.error("Get Soundclash error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Could not retrieve Soundclash.",
    });
  }
}

// POST: Cast one vote per participant
export async function voteSoundclash(req, res) {
  try {
    const { loungeId, soundclashId } = req.params;
    const { trackId } = req.body;

    if (
      !mongoose.isValidObjectId(loungeId) ||
      !mongoose.isValidObjectId(soundclashId) ||
      !mongoose.isValidObjectId(trackId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid lounge, Soundclash and track IDs are required.",
      });
    }

    const lounge = await Lounge.findById(loungeId);

    if (!lounge || lounge.status !== "active") {
      return res.status(404).json({
        success: false,
        message: "Active lounge not found.",
      });
    }

    if (!isParticipant(lounge, req.user.id)) {
      return res.status(403).json({
        success: false,
        message: "Join the lounge before voting.",
      });
    }

    const soundclash = await Soundclash.findOne({
      _id: soundclashId,
      loungeId,
      status: "active",
      endsAt: { $gt: new Date() },
      candidateTracks: trackId,
    });

    if (!soundclash) {
      return res.status(400).json({
        success: false,
        message: "Voting is closed or this track is not a candidate.",
      });
    }

    try {
      await SoundclashVote.create({
        soundclashId,
        loungeId,
        userId: req.user.id,
        trackId,
      });
    } catch (error) {
      if (error.code === 11000) {
        return res.status(409).json({
          success: false,
          message: "You have already voted in this Soundclash.",
        });
      }
      throw error;
    }

    const votes = await SoundclashVote.aggregate([
      { $match: { soundclashId: soundclash._id } },
      {
        $group: {
          _id: "$trackId",
          count: { $sum: 1 },
        },
      },
    ]);

    const voteCounts = Object.fromEntries(
      votes.map((item) => [String(item._id), item.count])
    );

    req.app.get("io")
      ?.to(`lounge:${loungeId}`)
      .emit("soundclash.votes.update", {
        loungeId,
        soundclashId,
        voteCounts,
      });

    return res.status(201).json({
      success: true,
      message: "Your Soundclash vote has been recorded.",
      voteCounts,
    });
  } catch (error) {
    console.error("Soundclash vote error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Could not record your vote.",
    });
  }
}
