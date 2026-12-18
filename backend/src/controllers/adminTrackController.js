
import mongoose from "mongoose";
import Track, { camelotKeys } from "../models/Track.js";

import {
  uploadTrackAudio,
  uploadTrackCover,
  deleteCloudinaryAsset,
} from "../services/cloudinaryService.js";

function validateTrackData(body, partial = false) {
  const fields = [
    "title",
    "artist",
    "genre",
    "bpm",
    "camelotKey",
    "energy",
    "valence",
  ];

  if (!partial) {
    for (const field of fields) {
      if (
        body[field] === undefined ||
        body[field] === null ||
        String(body[field]).trim() === ""
      ) {
        return `${field} is required.`;
      }
    }
  }

  const data = {};

  for (const field of fields) {
    if (body[field] === undefined) continue;

    data[field] =
      typeof body[field] === "string"
        ? body[field].trim()
        : body[field];
  }

  if (
    data.title !== undefined &&
    (typeof data.title !== "string" ||
      data.title.length > 150 ||
      !data.title)
  ) {
    return "Title must contain 1–150 characters.";
  }

  if (
    data.artist !== undefined &&
    (typeof data.artist !== "string" ||
      data.artist.length > 150 ||
      !data.artist)
  ) {
    return "Artist must contain 1–150 characters.";
  }

  if (
    data.genre !== undefined &&
    (typeof data.genre !== "string" ||
      data.genre.length > 80)
  ) {
    return "Genre cannot exceed 80 characters.";
  }

  if (data.bpm !== undefined) {
    const bpm = Number(data.bpm);

    if (!Number.isFinite(bpm) || bpm < 1 || bpm > 300) {
      return "BPM must be between 1 and 300.";
    }

    data.bpm = bpm;
  }

  if (data.camelotKey !== undefined) {
    if (!camelotKeys.includes(data.camelotKey)) {
      return "Invalid Camelot Key.";
    }
  }

  for (const field of ["energy", "valence"]) {
    if (data[field] !== undefined) {
      const value = Number(data[field]);

      if (!Number.isFinite(value) || value < 0 || value > 1) {
        return `${field} must be between 0 and 1.`;
      }

      data[field] = value;
    }
  }

  return data;
}

async function cleanupUploadedAssets(assets) {
  await Promise.allSettled(
    assets.map(({ publicId, resourceType }) =>
      deleteCloudinaryAsset(publicId, resourceType)
    )
  );
}

// GET /api/v1/admin/tracks
export async function getAdminTracks(req, res) {
  try {
    const tracks = await Track.find()
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      count: tracks.length,
      tracks,
    });
  } catch (error) {
    console.error("Admin get tracks error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch tracks.",
    });
  }
}

// POST /api/v1/admin/tracks
export async function createTrack(req, res) {
  const uploadedAssets = [];

  try {
    const data = validateTrackData(req.body);

    if (typeof data === "string") {
      return res.status(400).json({
        success: false,
        message: data,
      });
    }

    if (!req.files?.audio?.[0]) {
      return res.status(400).json({
        success: false,
        message: "Audio file is required.",
      });
    }

    const audioResult = await uploadTrackAudio(
      req.files.audio[0].buffer
    );

    uploadedAssets.push({
      publicId: audioResult.public_id,
      resourceType: "video",
    });

    let coverResult = null;

    if (req.files?.cover?.[0]) {
      coverResult = await uploadTrackCover(
        req.files.cover[0].buffer
      );

      uploadedAssets.push({
        publicId: coverResult.public_id,
        resourceType: "image",
      });
    }

    const track = await Track.create({
      ...data,
      audioUrl: audioResult.secure_url,
      audioPublicId: audioResult.public_id,
      coverUrl: coverResult?.secure_url || "",
      coverPublicId: coverResult?.public_id || "",
    });

    return res.status(201).json({
      success: true,
      message: "Track uploaded successfully.",
      track,
    });
  } catch (error) {
    await cleanupUploadedAssets(uploadedAssets);

   // console.error("Create track error:", error.message);
console.error("CREATE TRACK ERROR:", {
  message: error.message,
  http_code: error.http_code,
  name: error.name,
});
    if (error.name === "ValidationError") {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    return res.status(500).json({
      success: false,
      message: "Failed to upload track.",
    });
  }
}

// PUT /api/v1/admin/tracks/:trackId
export async function updateTrack(req, res) {
  const newAssets = [];
  const oldAssets = [];

  try {
    if (!mongoose.isValidObjectId(req.params.trackId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid track ID.",
      });
    }

    const data = validateTrackData(req.body, true);

    if (typeof data === "string") {
      return res.status(400).json({
        success: false,
        message: data,
      });
    }

    const track = await Track.findById(req.params.trackId);

    if (!track) {
      return res.status(404).json({
        success: false,
        message: "Track not found.",
      });
    }

    if (req.files?.audio?.[0]) {
      const result = await uploadTrackAudio(
        req.files.audio[0].buffer
      );

      newAssets.push({
        publicId: result.public_id,
        resourceType: "video",
      });

      if (track.audioPublicId) {
        oldAssets.push({
          publicId: track.audioPublicId,
          resourceType: "video",
        });
      }

      data.audioUrl = result.secure_url;
      data.audioPublicId = result.public_id;
    }

    if (req.files?.cover?.[0]) {
      const result = await uploadTrackCover(
        req.files.cover[0].buffer
      );

      newAssets.push({
        publicId: result.public_id,
        resourceType: "image",
      });

      if (track.coverPublicId) {
        oldAssets.push({
          publicId: track.coverPublicId,
          resourceType: "image",
        });
      }

      data.coverUrl = result.secure_url;
      data.coverPublicId = result.public_id;
    }

    Object.assign(track, data);

    await track.save();

    // Delete previous files only after the database update succeeds.
    await cleanupUploadedAssets(oldAssets);

    return res.status(200).json({
      success: true,
      message: "Track updated successfully.",
      track,
    });
  } catch (error) {
    await cleanupUploadedAssets(newAssets);

    console.error("Update track error:", error.message);

    if (error.name === "ValidationError") {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    return res.status(500).json({
      success: false,
      message: "Failed to update track.",
    });
  }
}

// DELETE /api/v1/admin/tracks/:trackId
export async function deleteTrack(req, res) {
  try {
    if (!mongoose.isValidObjectId(req.params.trackId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid track ID.",
      });
    }

    const track = await Track.findById(req.params.trackId);

    if (!track) {
      return res.status(404).json({
        success: false,
        message: "Track not found.",
      });
    }

    await track.deleteOne();

    await cleanupUploadedAssets([
      {
        publicId: track.audioPublicId,
        resourceType: "video",
      },
      {
        publicId: track.coverPublicId,
        resourceType: "image",
      },
    ]);

    return res.status(200).json({
      success: true,
      message: "Track deleted successfully.",
    });
  } catch (error) {
    console.error("Delete track error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to delete track.",
    });
  }
}
