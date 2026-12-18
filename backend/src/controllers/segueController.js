
import mongoose from "mongoose";
import Track from "../models/Track.js";
import User from "../models/User.js";
import { rankSegueCandidates } from "../services/acousticEngine.js";

export async function getSegueRecommendations(req, res) {
  try {
    const { trackId } = req.params;

    if (!mongoose.isValidObjectId(trackId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid track ID",
      });
    }

    const currentTrack = await Track.findById(trackId).lean();

    if (!currentTrack) {
      return res.status(404).json({
        success: false,
        message: "Current track not found",
      });
    }

    // Fetch logged-in user's listening history.
    const user = await User.findById(req.user.id)
      .select("recentlyPlayed")
      .lean();

    // Most recently played track comes first.
    const recentTrackIds = (user?.recentlyPlayed || [])
      .filter((item) => item.track)
      .sort(
        (a, b) =>
          new Date(b.playedAt).getTime() -
          new Date(a.playedAt).getTime()
      )
      .map((item) => String(item.track));

    const candidates = await Track.find({
      _id: { $ne: currentTrack._id },
    }).lean();

    const recommendations = rankSegueCandidates(
      currentTrack,
      candidates,
      recentTrackIds
    );

    return res.status(200).json({
      success: true,
      currentTrack: {
        id: currentTrack._id,
        title: currentTrack.title,
        bpm: currentTrack.bpm,
        camelotKey: currentTrack.camelotKey,
      },
      count: recommendations.length,
      recommendations,
    });
  } catch (error) {
    console.error("Segue recommendation error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to generate segue recommendations",
    });
  }
}
