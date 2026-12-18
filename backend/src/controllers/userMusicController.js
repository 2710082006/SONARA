
import mongoose from "mongoose";
import User from "../models/User.js";
import Track from "../models/Track.js";

export async function getRecentlyPlayed(req, res) {
  try {
    const user = await User.findById(req.user.id)
      .select("recentlyPlayed")
      .populate("recentlyPlayed.track");

    const history = (user?.recentlyPlayed || [])
      .filter((item) => item.track)
      .sort((a, b) => b.playedAt - a.playedAt);

    return res.json({
      success: true,
      recentlyPlayed: history,
    });
  } catch (error) {
    console.error("Get history error:", error);
    return res.status(500).json({
      success: false,
      message: "Could not load listening history.",
    });
  }
}

export async function recordRecentlyPlayed(req, res) {
  try {
    const { trackId } = req.params;

    if (!mongoose.isValidObjectId(trackId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid track ID.",
      });
    }

    const trackExists = await Track.exists({ _id: trackId });

    if (!trackExists) {
      return res.status(404).json({
        success: false,
        message: "Track not found.",
      });
    }

    await User.findByIdAndUpdate(req.user.id, {
      $pull: { recentlyPlayed: { track: trackId } },
    });

    const user = await User.findByIdAndUpdate(
      req.user.id,
      {
        $push: {
          recentlyPlayed: {
            $each: [{ track: trackId, playedAt: new Date() }],
            $position: 0,
            $slice: 50,
          },
        },
      },
      { new: true }
    ).select("_id");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Listening history updated.",
    });
  } catch (error) {
    console.error("Record history error:", error);
    return res.status(500).json({
      success: false,
      message: "Could not update listening history.",
    });
  }
}

export async function getTrackFeedback(req, res) {
  try {
    const user = await User.findById(req.user.id)
      .select("trackFeedback")
      .populate("trackFeedback.track");

    return res.json({
      success: true,
      feedback: (user?.trackFeedback || []).filter(
        (item) => item.track
      ),
    });
  } catch (error) {
    console.error("Get feedback error:", error);
    return res.status(500).json({
      success: false,
      message: "Could not load track feedback.",
    });
  }
}

export async function setTrackFeedback(req, res) {
  try {
    const { trackId } = req.params;
    const { rating } = req.body;

    if (!mongoose.isValidObjectId(trackId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid track ID.",
      });
    }

    if (!["like", "dislike"].includes(rating)) {
      return res.status(400).json({
        success: false,
        message: 'Rating must be "like" or "dislike".',
      });
    }

    const trackExists = await Track.exists({ _id: trackId });

    if (!trackExists) {
      return res.status(404).json({
        success: false,
        message: "Track not found.",
      });
    }

    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    const existing = user.trackFeedback.find(
      (item) => item.track.toString() === trackId
    );

    if (existing) {
      existing.rating = rating;
    } else {
      user.trackFeedback.push({ track: trackId, rating });
    }

    await user.save();

    return res.json({
      success: true,
      message: "Music preference saved.",
      feedback: user.trackFeedback,
    });
  } catch (error) {
    console.error("Save feedback error:", error);
    return res.status(500).json({
      success: false,
      message: "Could not save music preference.",
    });
  }
}

export async function deleteTrackFeedback(req, res) {
  try {
    const { trackId } = req.params;

    if (!mongoose.isValidObjectId(trackId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid track ID.",
      });
    }

    const user = await User.findByIdAndUpdate(
      req.user.id,
      { $pull: { trackFeedback: { track: trackId } } },
      { new: true }
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    return res.json({
      success: true,
      message: "Music preference removed.",
    });
  } catch (error) {
    console.error("Delete feedback error:", error);
    return res.status(500).json({
      success: false,
      message: "Could not remove music preference.",
    });
  }
}
