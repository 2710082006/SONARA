
import Track from "../models/Track.js";
import { classifyTrackSentiment } from "../services/sentimentEngine.js";
export async function getTracks(req, res) {
  try {
const tracks = await Track.find().sort({ createdAt: -1 }).lean();

const tracksWithSentiment = tracks.map((track) => ({
  ...track,
  sentiment: classifyTrackSentiment(track),
}));
    res.status(200).json({
      success: true,
      count: tracks.length,
    tracks: tracksWithSentiment,
    });
  } catch (error) {
      console.error("Get tracks error:", error.message);
    res.status(500).json({
      success: false,
      message: "Failed to fetch tracks",
    });
  }
}

export async function getTrackById(req, res) {
  try {
    const track = await Track.findById(req.params.trackId);

    if (!track) {
      return res.status(404).json({
        success: false,
        message: "Track not found",
      });
    }

    res.status(200).json({
      success: true,
      track,
    });
  } catch (error) {
    if (error.name === "CastError") {
      return res.status(400).json({
        success: false,
        message: "Invalid track ID",
      });
    }

    res.status(500).json({
      success: false,
      message: "Failed to fetch track",
    });
  }
}

export async function getAcousticProfile(req, res) {
  try {
    const track = await Track.findById(req.params.trackId).select(
      "title artist bpm camelotKey energy valence genre"
    );

    if (!track) {
      return res.status(404).json({
        success: false,
        message: "Track not found",
      });
    }

    res.status(200).json({
      success: true,
      acousticProfile: {
        title: track.title,
        artist: track.artist,
        bpm: track.bpm,
        camelotKey: track.camelotKey,
        energy: track.energy,
        valence: track.valence,
        genre: track.genre,
      },
    });
  } catch (error) {
    if (error.name === "CastError") {
      return res.status(400).json({
        success: false,
        message: "Invalid track ID",
      });
    }

    res.status(500).json({
      success: false,
      message: "Failed to fetch acoustic profile",
    });
  }
}

export async function getTrackSentiment(req, res) {
  try {
    const track = await Track.findById(req.params.trackId)
      .select("title artist energy valence genre");

    if (!track) {
      return res.status(404).json({
        success: false,
        message: "Track not found",
      });
    }

    const sentiment = classifyTrackSentiment(track);

    return res.status(200).json({
      success: true,
      track: {
        id: track._id,
        title: track.title,
        artist: track.artist,
      },
      sentiment,
    });
  } catch (error) {
    if (error.name === "CastError") {
      return res.status(400).json({
        success: false,
        message: "Invalid track ID",
      });
    }

    console.error("Track sentiment error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to analyze track sentiment",
    });
  }
}
