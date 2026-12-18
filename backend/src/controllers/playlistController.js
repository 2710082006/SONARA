
import mongoose from "mongoose";
import Playlist from "../models/Playlist.js";
import Track from "../models/Track.js";
import crypto from "crypto";
function getOwnerId(req) {
  return req.user?._id || req.user?.id || req.user?.userId;
}

export async function createPlaylist(req, res) {
  try {
    const ownerId = getOwnerId(req);

    if (!ownerId || !mongoose.isValidObjectId(ownerId)) {
      return res.status(401).json({
        success: false,
        message: "Authenticated user not found",
      });
    }

    const name =
      typeof req.body.name === "string" ? req.body.name.trim() : "";

    const description =
      typeof req.body.description === "string"
        ? req.body.description.trim()
        : "";

    if (!name) {
      return res.status(400).json({
        success: false,
        message: "Playlist name is required",
      });
    }

    const playlist = await Playlist.create({
      name,
      description,
      owner: ownerId,
      tracks: [],
    });

    return res.status(201).json({
      success: true,
      message: "Playlist created successfully",
      playlist,
    });
  } catch (error) {
    if (error.name === "ValidationError") {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    console.error("Create playlist error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to create playlist",
    });
  }
}

export async function getMyPlaylists(req, res) {
  try {
    const ownerId = getOwnerId(req);

    if (!ownerId || !mongoose.isValidObjectId(ownerId)) {
      return res.status(401).json({
        success: false,
        message: "Authenticated user not found",
      });
    }

    const playlists = await Playlist.find({ owner: ownerId })
      .populate("tracks")
      .sort({ updatedAt: -1 });

    return res.status(200).json({
      success: true,
      count: playlists.length,
      playlists,
    });
  } catch (error) {
    console.error("Fetch playlists error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch playlists",
    });
  }
}

export async function addTrackToPlaylist(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const { playlistId, trackId } = req.params;

    if (!ownerId || !mongoose.isValidObjectId(ownerId)) {
      return res.status(401).json({
        success: false,
        message: "Authenticated user not found",
      });
    }

    if (
      !mongoose.isValidObjectId(playlistId) ||
      !mongoose.isValidObjectId(trackId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid playlist or track ID",
      });
    }

    const playlist = await Playlist.findOne({
      _id: playlistId,
      owner: ownerId,
    });

    if (!playlist) {
      return res.status(404).json({
        success: false,
        message: "Playlist not found",
      });
    }

    const track = await Track.findById(trackId);

    if (!track) {
      return res.status(404).json({
        success: false,
        message: "Track not found",
      });
    }

    if (playlist.tracks.some((id) => id.equals(track._id))) {
      return res.status(409).json({
        success: false,
        message: "Track is already in this playlist",
      });
    }

    playlist.tracks.push(track._id);
    await playlist.save();
    await playlist.populate("tracks");

    return res.status(200).json({
      success: true,
      message: "Track added to playlist",
      playlist,
    });
  } catch (error) {
    console.error("Add playlist track error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to add track",
    });
  }
}

export async function removeTrackFromPlaylist(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const { playlistId, trackId } = req.params;

    if (!ownerId || !mongoose.isValidObjectId(ownerId)) {
      return res.status(401).json({
        success: false,
        message: "Authenticated user not found",
      });
    }

    if (
      !mongoose.isValidObjectId(playlistId) ||
      !mongoose.isValidObjectId(trackId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid playlist or track ID",
      });
    }

    const playlist = await Playlist.findOne({
      _id: playlistId,
      owner: ownerId,
    });

    if (!playlist) {
      return res.status(404).json({
        success: false,
        message: "Playlist not found",
      });
    }

    const previousLength = playlist.tracks.length;

    playlist.tracks = playlist.tracks.filter(
      (id) => !id.equals(trackId)
    );

    if (playlist.tracks.length === previousLength) {
      return res.status(404).json({
        success: false,
        message: "Track not found in this playlist",
      });
    }

    await playlist.save();
    await playlist.populate("tracks");

    return res.status(200).json({
      success: true,
      message: "Track removed from playlist",
      playlist,
    });
  } catch (error) {
    console.error("Remove playlist track error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to remove track",
    });
  }
}

export async function updatePlaylist(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const { playlistId } = req.params;

    if (!ownerId || !mongoose.isValidObjectId(ownerId)) {
      return res.status(401).json({
        success: false,
        message: "Authenticated user not found",
      });
    }

    if (!mongoose.isValidObjectId(playlistId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid playlist ID",
      });
    }

    const updates = {};

    if (typeof req.body.name === "string") {
      const name = req.body.name.trim();

      if (!name) {
        return res.status(400).json({
          success: false,
          message: "Playlist name cannot be empty",
        });
      }

      updates.name = name;
    }

    if (typeof req.body.description === "string") {
      updates.description = req.body.description.trim();
    }
if (typeof req.body.coverImage === "string") {
  updates.coverImage = req.body.coverImage.trim();
}
if (req.body.visibility !== undefined) {
  if (!["public", "private"].includes(req.body.visibility)) {
    return res.status(400).json({
      success: false,
      message: "Invalid playlist visibility",
    });
  }

  updates.visibility = req.body.visibility;

  if (req.body.visibility === "public") {
    const existing = await Playlist.findOne({
      _id: playlistId,
      owner: ownerId,
    });

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Playlist not found",
      });
    }

    updates.shareId =
      existing.shareId || crypto.randomBytes(16).toString("hex");
  } else {
    updates.shareId = undefined;
  }
}
    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid updates provided",
      });
    }

    const playlist = await Playlist.findOneAndUpdate(
      { _id: playlistId, owner: ownerId },
      { $set: updates },
      { new: true, runValidators: true }
    ).populate("tracks");

    if (!playlist) {
      return res.status(404).json({
        success: false,
        message: "Playlist not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Playlist updated successfully",
      playlist,
    });
  } catch (error) {
    console.error("Update playlist error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to update playlist",
    });
  }
}
export async function deletePlaylist(req, res) {
  try {
    const ownerId = getOwnerId(req);

if (!ownerId || !mongoose.isValidObjectId(ownerId)) {
  return res.status(401).json({
    success: false,
    message: "Authenticated user not found",
  });
}
    const { playlistId } = req.params;

    if (!ownerId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    if (!mongoose.isValidObjectId(playlistId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid playlist ID.",
      });
    }

    const playlist = await Playlist.findOneAndDelete({
      _id: playlistId,
      owner: ownerId,
    });

    if (!playlist) {
      return res.status(404).json({
        success: false,
        message: "Playlist not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Playlist deleted successfully.",
    });
  } catch (error) {
    console.error("Delete playlist error:", error);

    return res.status(500).json({
      success: false,
      message: "Could not delete playlist.",
    });
  }
}
export async function duplicatePlaylist(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const { playlistId } = req.params;

    if (!ownerId || !mongoose.isValidObjectId(ownerId)) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    if (!mongoose.isValidObjectId(playlistId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid playlist ID",
      });
    }

    const original = await Playlist.findOne({
      _id: playlistId,
      owner: ownerId,
    });

    if (!original) {
      return res.status(404).json({
        success: false,
        message: "Playlist not found",
      });
    }

    const duplicate = await Playlist.create({
      name: `${original.name} (Copy)`.slice(0, 60),
      description: original.description,
      coverImage: original.coverImage,
      owner: ownerId,
      tracks: original.tracks,
    });

    await duplicate.populate("tracks");

    return res.status(201).json({
      success: true,
      playlist: duplicate,
    });
  } catch (error) {
    console.error("Duplicate playlist error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to duplicate playlist",
    });
  }
}
export async function reorderPlaylistTracks(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const { playlistId } = req.params;
    const { trackIds } = req.body;

    if (
      !ownerId ||
      !mongoose.isValidObjectId(ownerId) ||
      !mongoose.isValidObjectId(playlistId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid playlist or owner ID",
      });
    }

    if (
      !Array.isArray(trackIds) ||
      !trackIds.every((id) => mongoose.isValidObjectId(id))
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid track order",
      });
    }

    if (new Set(trackIds.map(String)).size !== trackIds.length) {
      return res.status(400).json({
        success: false,
        message: "Duplicate track IDs are not allowed",
      });
    }

    const playlist = await Playlist.findOne({
      _id: playlistId,
      owner: ownerId,
    });

    if (!playlist) {
      return res.status(404).json({
        success: false,
        message: "Playlist not found",
      });
    }

    const existingIds = playlist.tracks.map(String);

    if (
      existingIds.length !== trackIds.length ||
      !trackIds.every((id) => existingIds.includes(String(id)))
    ) {
      return res.status(400).json({
        success: false,
        message: "Track list does not match this playlist",
      });
    }

    playlist.tracks = trackIds;
    await playlist.save();
    await playlist.populate("tracks");

    return res.json({
      success: true,
      playlist,
    });
  } catch (error) {
    console.error("Reorder playlist error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to reorder playlist",
    });
  }
}
export async function bulkRemovePlaylistTracks(req, res) {
  try {
    const ownerId = getOwnerId(req);
    const { playlistId } = req.params;
    const { trackIds } = req.body;

    if (
      !ownerId ||
      !mongoose.isValidObjectId(ownerId) ||
      !mongoose.isValidObjectId(playlistId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid playlist or owner ID",
      });
    }

    if (
      !Array.isArray(trackIds) ||
      trackIds.length === 0 ||
      !trackIds.every((id) => mongoose.isValidObjectId(id))
    ) {
      return res.status(400).json({
        success: false,
        message: "Select valid tracks to remove",
      });
    }

    const playlist = await Playlist.findOne({
      _id: playlistId,
      owner: ownerId,
    });

    if (!playlist) {
      return res.status(404).json({
        success: false,
        message: "Playlist not found",
      });
    }

    const removeIds = new Set(trackIds.map(String));

    playlist.tracks = playlist.tracks.filter(
      (trackId) => !removeIds.has(String(trackId))
    );

    await playlist.save();
    await playlist.populate("tracks");

    return res.json({
      success: true,
      playlist,
    });
  } catch (error) {
    console.error("Bulk remove error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to remove selected tracks",
    });
  }
}
export async function getSharedPlaylist(req, res) {
  try {
    const { shareId } = req.params;

    if (!shareId) {
      return res.status(400).json({
        success: false,
        message: "Share ID is required",
      });
    }

    const playlist = await Playlist.findOne({
      shareId,
      visibility: "public",
    }).populate("tracks");

    if (!playlist) {
      return res.status(404).json({
        success: false,
        message: "Shared playlist not found or is private",
      });
    }

    return res.json({
      success: true,
      playlist,
    });
  } catch (error) {
    console.error("Shared playlist error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load shared playlist",
    });
  }
}