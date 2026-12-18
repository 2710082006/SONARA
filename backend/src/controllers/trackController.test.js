
import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../models/Track.js", () => ({
  default: {
    find: vi.fn(),
    findById: vi.fn(),
  },
}));

vi.mock("../services/sentimentEngine.js", () => ({
  classifyTrackSentiment: vi.fn(),
}));

import Track from "../models/Track.js";
import { classifyTrackSentiment } from "../services/sentimentEngine.js";

import {
  getTracks,
  getTrackById,
  getAcousticProfile,
  getTrackSentiment,
} from "./trackController.js";

const TRACK_ID = "aaaaaaaaaaaaaaaaaaaaaaaa";

const sampleTrack = {
  _id: TRACK_ID,
  title: "Midnight City",
  artist: "M83",
  bpm: 105,
  camelotKey: "8A",
  energy: 0.85,
  valence: 0.75,
  genre: "Electronic",
};

function createRequest(trackId = TRACK_ID) {
  return {
    params: { trackId },
  };
}

function createResponse() {
  return {
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
  };
}

describe("Track Controller", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // GET ALL TRACKS
  describe("getTracks", () => {
    it("should return all tracks successfully", async () => {
      const tracks = [sampleTrack, { ...sampleTrack, _id: "bbbbbbbbbbbbbbbbbbbbbbbb" }];

      Track.find.mockReturnValue({
        sort: vi.fn().mockReturnValue({
          lean: vi.fn().mockResolvedValue(tracks),
        }),
      });

      classifyTrackSentiment.mockReturnValue("Happy");

      const req = createRequest();
      const res = createResponse();

      await getTracks(req, res);

      expect(Track.find).toHaveBeenCalledTimes(1);
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        count: 2,
        tracks: tracks.map((track) => ({
          ...track,
          sentiment: "Happy",
        })),
      });
    });

    it("should return an empty array when no tracks exist", async () => {
      Track.find.mockReturnValue({
        sort: vi.fn().mockReturnValue({
          lean: vi.fn().mockResolvedValue([]),
        }),
      });

      const req = createRequest();
      const res = createResponse();

      await getTracks(req, res);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        count: 0,
        tracks: [],
      });
    });

    it("should sort tracks by newest first", async () => {
      const sort = vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue([sampleTrack]),
      });

      Track.find.mockReturnValue({ sort });

      const req = createRequest();
      const res = createResponse();

      await getTracks(req, res);

      expect(sort).toHaveBeenCalledWith({ createdAt: -1 });
    });

    it("should classify sentiment for every track", async () => {
      const tracks = [
        { ...sampleTrack, title: "Track One" },
        { ...sampleTrack, title: "Track Two" },
      ];

      Track.find.mockReturnValue({
        sort: vi.fn().mockReturnValue({
          lean: vi.fn().mockResolvedValue(tracks),
        }),
      });

      classifyTrackSentiment
        .mockReturnValueOnce("Happy")
        .mockReturnValueOnce("Chill");

      const req = createRequest();
      const res = createResponse();

      await getTracks(req, res);

      expect(classifyTrackSentiment).toHaveBeenCalledTimes(2);
      expect(classifyTrackSentiment).toHaveBeenNthCalledWith(1, tracks[0]);
      expect(classifyTrackSentiment).toHaveBeenNthCalledWith(2, tracks[1]);
    });

    it("should return 500 when database query fails", async () => {
      Track.find.mockReturnValue({
        sort: vi.fn().mockReturnValue({
          lean: vi.fn().mockRejectedValue(new Error("Database error")),
        }),
      });

      const req = createRequest();
      const res = createResponse();

      await getTracks(req, res);

      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        message: "Failed to fetch tracks",
      });
    });

    it("should return 500 when sentiment classification fails", async () => {
      Track.find.mockReturnValue({
        sort: vi.fn().mockReturnValue({
          lean: vi.fn().mockResolvedValue([sampleTrack]),
        }),
      });

      classifyTrackSentiment.mockImplementation(() => {
        throw new Error("Sentiment error");
      });

      const req = createRequest();
      const res = createResponse();

      await getTracks(req, res);

      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        message: "Failed to fetch tracks",
      });
    });
  });

  // GET TRACK BY ID
  describe("getTrackById", () => {
    it("should return a track successfully", async () => {
      Track.findById.mockResolvedValue(sampleTrack);

      const req = createRequest();
      const res = createResponse();

      await getTrackById(req, res);

      expect(Track.findById).toHaveBeenCalledWith(TRACK_ID);
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        track: sampleTrack,
      });
    });

    it("should return 404 when track does not exist", async () => {
      Track.findById.mockResolvedValue(null);

      const req = createRequest();
      const res = createResponse();

      await getTrackById(req, res);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        message: "Track not found",
      });
    });

    it("should return 400 for invalid track ID", async () => {
      const error = new Error("Invalid ID");
      error.name = "CastError";

      Track.findById.mockRejectedValue(error);

      const req = createRequest("invalid-id");
      const res = createResponse();

      await getTrackById(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        message: "Invalid track ID",
      });
    });

    it("should return 500 when database query fails", async () => {
      Track.findById.mockRejectedValue(new Error("Database error"));

      const req = createRequest();
      const res = createResponse();

      await getTrackById(req, res);

      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        message: "Failed to fetch track",
      });
    });
  });

  // GET ACOUSTIC PROFILE
  describe("getAcousticProfile", () => {
    it("should return acoustic profile successfully", async () => {
      Track.findById.mockReturnValue({
        select: vi.fn().mockResolvedValue(sampleTrack),
      });

      const req = createRequest();
      const res = createResponse();

      await getAcousticProfile(req, res);

      expect(Track.findById).toHaveBeenCalledWith(TRACK_ID);
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        acousticProfile: {
          title: sampleTrack.title,
          artist: sampleTrack.artist,
          bpm: sampleTrack.bpm,
          camelotKey: sampleTrack.camelotKey,
          energy: sampleTrack.energy,
          valence: sampleTrack.valence,
          genre: sampleTrack.genre,
        },
      });
    });

    it("should request only acoustic profile fields", async () => {
      const select = vi.fn().mockResolvedValue(sampleTrack);

      Track.findById.mockReturnValue({ select });

      const req = createRequest();
      const res = createResponse();

      await getAcousticProfile(req, res);

      expect(select).toHaveBeenCalledWith(
        "title artist bpm camelotKey energy valence genre"
      );
    });

    it("should return 404 when track does not exist", async () => {
      Track.findById.mockReturnValue({
        select: vi.fn().mockResolvedValue(null),
      });

      const req = createRequest();
      const res = createResponse();

      await getAcousticProfile(req, res);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        message: "Track not found",
      });
    });

    it("should return 400 for invalid track ID", async () => {
      const error = new Error("Invalid ID");
      error.name = "CastError";

      Track.findById.mockReturnValue({
        select: vi.fn().mockRejectedValue(error),
      });

      const req = createRequest("invalid-id");
      const res = createResponse();

      await getAcousticProfile(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        message: "Invalid track ID",
      });
    });

    it("should return 500 when database query fails", async () => {
      Track.findById.mockReturnValue({
        select: vi.fn().mockRejectedValue(new Error("Database error")),
      });

      const req = createRequest();
      const res = createResponse();

      await getAcousticProfile(req, res);

      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        message: "Failed to fetch acoustic profile",
      });
    });
  });

  // GET TRACK SENTIMENT
  describe("getTrackSentiment", () => {
    it("should return track sentiment successfully", async () => {
      const sentiment = {
        mood: "Happy",
        score: 0.85,
      };

      Track.findById.mockReturnValue({
        select: vi.fn().mockResolvedValue(sampleTrack),
      });

      classifyTrackSentiment.mockReturnValue(sentiment);

      const req = createRequest();
      const res = createResponse();

      await getTrackSentiment(req, res);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        track: {
          id: TRACK_ID,
          title: sampleTrack.title,
          artist: sampleTrack.artist,
        },
        sentiment,
      });
    });

    it("should request only sentiment-related fields", async () => {
      const select = vi.fn().mockResolvedValue(sampleTrack);

      Track.findById.mockReturnValue({ select });

      const req = createRequest();
      const res = createResponse();

      await getTrackSentiment(req, res);

      expect(select).toHaveBeenCalledWith(
        "title artist energy valence genre"
      );
    });

    it("should classify the fetched track", async () => {
      Track.findById.mockReturnValue({
        select: vi.fn().mockResolvedValue(sampleTrack),
      });

      classifyTrackSentiment.mockReturnValue("Chill");

      const req = createRequest();
      const res = createResponse();

      await getTrackSentiment(req, res);

      expect(classifyTrackSentiment).toHaveBeenCalledWith(sampleTrack);
    });

    it("should return 404 when track does not exist", async () => {
      Track.findById.mockReturnValue({
        select: vi.fn().mockResolvedValue(null),
      });

      const req = createRequest();
      const res = createResponse();

      await getTrackSentiment(req, res);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        message: "Track not found",
      });
    });

    it("should return 400 for invalid track ID", async () => {
      const error = new Error("Invalid ID");
      error.name = "CastError";

      Track.findById.mockReturnValue({
        select: vi.fn().mockRejectedValue(error),
      });

      const req = createRequest("invalid-id");
      const res = createResponse();

      await getTrackSentiment(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        message: "Invalid track ID",
      });
    });

    it("should return 500 when database query fails", async () => {
      Track.findById.mockReturnValue({
        select: vi.fn().mockRejectedValue(new Error("Database error")),
      });

      const req = createRequest();
      const res = createResponse();

      await getTrackSentiment(req, res);

      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        message: "Failed to analyze track sentiment",
      });
    });

    it("should return 500 when sentiment classification fails", async () => {
      Track.findById.mockReturnValue({
        select: vi.fn().mockResolvedValue(sampleTrack),
      });

      classifyTrackSentiment.mockImplementation(() => {
        throw new Error("Sentiment error");
      });

      const req = createRequest();
      const res = createResponse();

      await getTrackSentiment(req, res);

      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        message: "Failed to analyze track sentiment",
      });
    });
  });
});
