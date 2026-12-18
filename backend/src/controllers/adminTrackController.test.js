
import { beforeEach, describe, expect, it, vi } from "vitest";

const { Track, cloudinary } = vi.hoisted(() => ({
  Track: {
    find: vi.fn(),
    create: vi.fn(),
    findById: vi.fn(),
  },
  cloudinary: {
    uploadTrackAudio: vi.fn(),
    uploadTrackCover: vi.fn(),
    deleteCloudinaryAsset: vi.fn(),
  },
}));

vi.mock("../models/Track.js", () => ({
  default: Track,
  camelotKeys: ["1A", "2A", "3A", "4A"],
}));

vi.mock("../services/cloudinaryService.js", () => cloudinary);

import {
  getAdminTracks,
  createTrack,
  updateTrack,
  deleteTrack,
} from "./adminTrackController.js";

function mockRes() {
  const res = {};
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res;
}

const validBody = {
  title: "Test Track",
  artist: "Test Artist",
  genre: "House",
  bpm: "120",
  camelotKey: "1A",
  energy: "0.8",
  valence: "0.7",
};

function makeTrack(overrides = {}) {
  return {
    _id: "track123",
    ...overrides,
    save: vi.fn().mockResolvedValue(true),
    deleteOne: vi.fn().mockResolvedValue(true),
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  cloudinary.deleteCloudinaryAsset.mockResolvedValue({});
});

describe("adminTrackController", () => {
  describe("getAdminTracks", () => {
    it("returns all tracks", async () => {
      const tracks = [{ title: "Track 1" }, { title: "Track 2" }];

      Track.find.mockReturnValue({
        sort: vi.fn().mockReturnValue({
          lean: vi.fn().mockResolvedValue(tracks),
        }),
      });

      const res = mockRes();

      await getAdminTracks({}, res);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        count: 2,
        tracks,
      });
    });

    it("handles database errors", async () => {
      Track.find.mockReturnValue({
        sort: vi.fn().mockReturnValue({
          lean: vi.fn().mockRejectedValue(new Error("DB error")),
        }),
      });

      const res = mockRes();

      await getAdminTracks({}, res);

      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        message: "Failed to fetch tracks.",
      });
    });
  });

  describe("createTrack", () => {
    it("rejects missing required fields", async () => {
      const res = mockRes();

      await createTrack(
        { body: {}, files: { audio: [{ buffer: Buffer.from("audio") }] } },
        res
      );

      expect(res.status).toHaveBeenCalledWith(400);
      expect(cloudinary.uploadTrackAudio).not.toHaveBeenCalled();
    });

    it.each([
      ["invalid BPM", { ...validBody, bpm: "301" }],
      ["invalid Camelot key", { ...validBody, camelotKey: "99A" }],
      ["invalid energy", { ...validBody, energy: "1.5" }],
      ["invalid valence", { ...validBody, valence: "-1" }],
      ["empty title", { ...validBody, title: "   " }],
      ["long title", { ...validBody, title: "a".repeat(151) }],
      ["long artist", { ...validBody, artist: "a".repeat(151) }],
      ["long genre", { ...validBody, genre: "a".repeat(81) }],
    ])("rejects %s", async (_label, body) => {
      const res = mockRes();

      await createTrack(
        { body, files: { audio: [{ buffer: Buffer.from("audio") }] } },
        res
      );

      expect(res.status).toHaveBeenCalledWith(400);
      expect(Track.create).not.toHaveBeenCalled();
    });

    it("requires an audio file", async () => {
      const res = mockRes();

      await createTrack({ body: validBody, files: {} }, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        message: "Audio file is required.",
      });
    });

    it("creates a track with audio and cover", async () => {
      cloudinary.uploadTrackAudio.mockResolvedValue({
        public_id: "audio123",
        secure_url: "audio-url",
      });

      cloudinary.uploadTrackCover.mockResolvedValue({
        public_id: "cover123",
        secure_url: "cover-url",
      });

      const track = { _id: "track123" };
      Track.create.mockResolvedValue(track);

      const res = mockRes();

      await createTrack(
        {
          body: validBody,
          files: {
            audio: [{ buffer: Buffer.from("audio") }],
            cover: [{ buffer: Buffer.from("cover") }],
          },
        },
        res
      );

      expect(Track.create).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "Test Track",
          artist: "Test Artist",
          bpm: 120,
          energy: 0.8,
          valence: 0.7,
          audioUrl: "audio-url",
          audioPublicId: "audio123",
          coverUrl: "cover-url",
          coverPublicId: "cover123",
        })
      );

      expect(res.status).toHaveBeenCalledWith(201);
      expect(cloudinary.uploadTrackCover).toHaveBeenCalled();
    });

    it("creates a track without an optional cover", async () => {
      cloudinary.uploadTrackAudio.mockResolvedValue({
        public_id: "audio123",
        secure_url: "audio-url",
      });

      Track.create.mockResolvedValue({ _id: "track123" });

      const res = mockRes();

      await createTrack(
        {
          body: validBody,
          files: {
            audio: [{ buffer: Buffer.from("audio") }],
          },
        },
        res
      );

      expect(Track.create).toHaveBeenCalledWith(
        expect.objectContaining({
          coverUrl: "",
          coverPublicId: "",
        })
      );

      expect(res.status).toHaveBeenCalledWith(201);
    });

    it("cleans uploaded audio if cover upload fails", async () => {
      cloudinary.uploadTrackAudio.mockResolvedValue({
        public_id: "audio123",
        secure_url: "audio-url",
      });

      cloudinary.uploadTrackCover.mockRejectedValue(
        new Error("Cover upload failed")
      );

      const res = mockRes();

      await createTrack(
        {
          body: validBody,
          files: {
            audio: [{ buffer: Buffer.from("audio") }],
            cover: [{ buffer: Buffer.from("cover") }],
          },
        },
        res
      );

      expect(cloudinary.deleteCloudinaryAsset).toHaveBeenCalledWith(
        "audio123",
        "video"
      );

      expect(res.status).toHaveBeenCalledWith(500);
    });

    it("returns 400 for Mongoose validation errors", async () => {
      cloudinary.uploadTrackAudio.mockResolvedValue({
        public_id: "audio123",
        secure_url: "audio-url",
      });

      Track.create.mockRejectedValue(
        Object.assign(new Error("Validation failed"), {
          name: "ValidationError",
        })
      );

      const res = mockRes();

      await createTrack(
        {
          body: validBody,
          files: {
            audio: [{ buffer: Buffer.from("audio") }],
          },
        },
        res
      );

      expect(res.status).toHaveBeenCalledWith(400);
      expect(cloudinary.deleteCloudinaryAsset).toHaveBeenCalledWith(
        "audio123",
        "video"
      );
    });

    it("returns 500 for upload/database errors", async () => {
      cloudinary.uploadTrackAudio.mockRejectedValue(
        new Error("Cloudinary error")
      );

      const res = mockRes();

      await createTrack(
        {
          body: validBody,
          files: {
            audio: [{ buffer: Buffer.from("audio") }],
          },
        },
        res
      );

      expect(res.status).toHaveBeenCalledWith(500);
    });
  });

  describe("updateTrack", () => {
    it("rejects invalid track IDs", async () => {
      const res = mockRes();

      await updateTrack(
        { params: { trackId: "invalid" }, body: {} },
        res
      );

      expect(res.status).toHaveBeenCalledWith(400);
    });

    it("returns 404 if track does not exist", async () => {
      Track.findById.mockResolvedValue(null);

      const res = mockRes();

      await updateTrack(
        {
          params: { trackId: "507f1f77bcf86cd799439011" },
          body: { title: "Updated" },
        },
        res
      );

      expect(res.status).toHaveBeenCalledWith(404);
    });

    it("rejects invalid partial data", async () => {
      const res = mockRes();

      await updateTrack(
        {
          params: { trackId: "507f1f77bcf86cd799439011" },
          body: { bpm: "500" },
        },
        res
      );

      expect(res.status).toHaveBeenCalledWith(400);
      expect(Track.findById).not.toHaveBeenCalled();
    });

    it("updates track fields without uploading new assets", async () => {
      const track = makeTrack();
      Track.findById.mockResolvedValue(track);

      const res = mockRes();

      await updateTrack(
        {
          params: { trackId: "507f1f77bcf86cd799439011" },
          body: { title: "Updated Track", bpm: "125" },
        },
        res
      );

      expect(track.title).toBe("Updated Track");
      expect(track.bpm).toBe(125);
      expect(track.save).toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(200);
      expect(cloudinary.deleteCloudinaryAsset).not.toHaveBeenCalled();
    });

    it("replaces audio and deletes the old audio after saving", async () => {
      const track = makeTrack({ audioPublicId: "old-audio" });
      Track.findById.mockResolvedValue(track);

      cloudinary.uploadTrackAudio.mockResolvedValue({
        public_id: "new-audio",
        secure_url: "new-audio-url",
      });

      const res = mockRes();

      await updateTrack(
        {
          params: { trackId: "507f1f77bcf86cd799439011" },
          body: {},
          files: { audio: [{ buffer: Buffer.from("new audio") }] },
        },
        res
      );

      expect(track.audioPublicId).toBe("new-audio");
      expect(track.save).toHaveBeenCalled();
      expect(cloudinary.deleteCloudinaryAsset).toHaveBeenCalledWith(
        "old-audio",
        "video"
      );
      expect(res.status).toHaveBeenCalledWith(200);
    });

    it("cleans newly uploaded assets if saving fails", async () => {
      const track = makeTrack({ audioPublicId: "old-audio" });
      track.save.mockRejectedValue(new Error("Save failed"));
      Track.findById.mockResolvedValue(track);

      cloudinary.uploadTrackAudio.mockResolvedValue({
        public_id: "new-audio",
        secure_url: "new-audio-url",
      });

      const res = mockRes();

      await updateTrack(
        {
          params: { trackId: "507f1f77bcf86cd799439011" },
          body: {},
          files: { audio: [{ buffer: Buffer.from("new audio") }] },
        },
        res
      );

      expect(cloudinary.deleteCloudinaryAsset).toHaveBeenCalledWith(
        "new-audio",
        "video"
      );

      expect(res.status).toHaveBeenCalledWith(500);
    });

    it("returns 400 for Mongoose validation errors", async () => {
      const track = makeTrack();
      track.save.mockRejectedValue(
        Object.assign(new Error("Invalid track"), {
          name: "ValidationError",
        })
      );

      Track.findById.mockResolvedValue(track);

      const res = mockRes();

      await updateTrack(
        {
          params: { trackId: "507f1f77bcf86cd799439011" },
          body: { title: "Updated" },
        },
        res
      );

      expect(res.status).toHaveBeenCalledWith(400);
    });
  });

  describe("deleteTrack", () => {
    it("rejects invalid IDs", async () => {
      const res = mockRes();

      await deleteTrack({ params: { trackId: "bad-id" } }, res);

      expect(res.status).toHaveBeenCalledWith(400);
    });

    it("returns 404 for missing tracks", async () => {
      Track.findById.mockResolvedValue(null);

      const res = mockRes();

      await deleteTrack(
        { params: { trackId: "507f1f77bcf86cd799439011" } },
        res
      );

      expect(res.status).toHaveBeenCalledWith(404);
    });

    it("deletes track and its Cloudinary assets", async () => {
      const track = makeTrack({
        audioPublicId: "audio123",
        coverPublicId: "cover123",
      });

      Track.findById.mockResolvedValue(track);

      const res = mockRes();

      await deleteTrack(
        { params: { trackId: "507f1f77bcf86cd799439011" } },
        res
      );

      expect(track.deleteOne).toHaveBeenCalled();
      expect(cloudinary.deleteCloudinaryAsset).toHaveBeenCalledWith(
        "audio123",
        "video"
      );
      expect(cloudinary.deleteCloudinaryAsset).toHaveBeenCalledWith(
        "cover123",
        "image"
      );
      expect(res.status).toHaveBeenCalledWith(200);
    });

    it("handles delete errors", async () => {
      Track.findById.mockRejectedValue(new Error("DB error"));

      const res = mockRes();

      await deleteTrack(
        { params: { trackId: "507f1f77bcf86cd799439011" } },
        res
      );

      expect(res.status).toHaveBeenCalledWith(500);
    });
  });
});
