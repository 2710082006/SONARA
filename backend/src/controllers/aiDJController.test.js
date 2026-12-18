
import { describe, it, expect, vi, beforeEach } from "vitest";
import mongoose from "mongoose";
import Lounge from "../models/Lounge.js";
import { retrieveRelevantTracks } from "../services/ragRetrievalService.js";
import { generateDJAssistantResponse } from "../services/geminiAssistantService.js";
import { askLoungeAssistant } from "./aiDJController.js";

vi.mock("../models/Lounge.js", () => ({
  default: {
    findOne: vi.fn(),
  },
}));

vi.mock("../services/ragRetrievalService.js", () => ({
  retrieveRelevantTracks: vi.fn(),
}));

vi.mock("../services/geminiAssistantService.js", () => ({
  generateDJAssistantResponse: vi.fn(),
}));

const LOUNGE_ID = "507f1f77bcf86cd799439011";
const USER_ID = "507f191e810c19729de860ea";

const track = {
  _id: "507f1f77bcf86cd799439012",
  title: "Blinding Lights",
  artist: "The Weeknd",
  genre: "Synthwave",
  bpm: 171,
  camelotKey: "8B",
  energy: 0.9,
  valence: 0.8,
};

const createLounge = (overrides = {}) => ({
  _id: LOUNGE_ID,
  name: "Test Lounge",
  status: "active",
  participants: [{ userId: USER_ID }],
  currentTrack: track,
  queue: [track],
  ...overrides,
});

const createResponse = () => {
  const res = {
    status: vi.fn(),
    json: vi.fn(),
  };

  res.status.mockReturnValue(res);
  res.json.mockReturnValue(res);

  return res;
};

const createRequest = (overrides = {}) => ({
  params: { loungeId: LOUNGE_ID },
  body: { question: "Suggest a song for this mood" },
  user: { id: USER_ID },
  ...overrides,
});

const mockLoungeQuery = (lounge) => {
  const query = {
    populate: vi.fn(),
  };

  query.populate
    .mockReturnValueOnce(query)
    .mockReturnValueOnce(Promise.resolve(lounge));

  Lounge.findOne.mockReturnValue(query);

  return query;
};

describe("AI DJ Controller - askLoungeAssistant", () => {
  let req;
  let res;

  beforeEach(() => {
    vi.clearAllMocks();

    req = createRequest();
    res = createResponse();

    retrieveRelevantTracks.mockResolvedValue([track]);
    generateDJAssistantResponse.mockResolvedValue(
      "Try playing Blinding Lights next!"
    );
  });

  it("should return an AI-generated response successfully", async () => {
    mockLoungeQuery(createLounge());

    await askLoungeAssistant(req, res);

    expect(Lounge.findOne).toHaveBeenCalledWith({
      _id: LOUNGE_ID,
      status: "active",
    });

    expect(retrieveRelevantTracks).toHaveBeenCalledWith(
      "Suggest a song for this mood"
    );

    expect(generateDJAssistantResponse).toHaveBeenCalledWith(
      expect.objectContaining({
        question: "Suggest a song for this mood",
        context: expect.objectContaining({
          lounge: expect.objectContaining({
            name: "Test Lounge",
            status: "active",
          }),
        }),
      })
    );

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      answer: "Try playing Blinding Lights next!",
      context: {
        currentTrack: expect.objectContaining({
          title: "Blinding Lights",
          artist: "The Weeknd",
        }),
        queueCount: 1,
        retrievedTrackCount: 1,
      },
    });
  });

  it("should reject an invalid lounge ID", async () => {
    req.params.loungeId = "invalid-id";

    await askLoungeAssistant(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: "Invalid lounge ID.",
    });
    expect(Lounge.findOne).not.toHaveBeenCalled();
  });

  it.each([
    ["empty question", ""],
    ["whitespace question", "   "],
    ["question longer than 1000 characters", "a".repeat(1001)],
    ["numeric question", 123],
    ["null question", null],
    ["missing question", undefined],
  ])("should reject %s", async (_, question) => {
    req.body.question = question;

    await askLoungeAssistant(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: "Question must contain 1–1000 characters.",
    });
    expect(Lounge.findOne).not.toHaveBeenCalled();
  });

  it("should accept a question containing exactly 1000 characters", async () => {
    req.body.question = "a".repeat(1000);
    mockLoungeQuery(createLounge());

    await askLoungeAssistant(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(retrieveRelevantTracks).toHaveBeenCalledWith("a".repeat(1000));
  });

  it("should return 404 when active lounge does not exist", async () => {
    mockLoungeQuery(null);

    await askLoungeAssistant(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: "Active lounge not found.",
    });
    expect(retrieveRelevantTracks).not.toHaveBeenCalled();
  });

  it("should reject a user who is not a lounge member", async () => {
    mockLoungeQuery(
      createLounge({
        participants: [{ userId: "another-user" }],
      })
    );

    await askLoungeAssistant(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: "You must join this lounge to use its AI assistant.",
    });
    expect(retrieveRelevantTracks).not.toHaveBeenCalled();
  });

  it("should support populated participant IDs represented as strings", async () => {
    mockLoungeQuery(
      createLounge({
        participants: [{ userId: USER_ID }],
      })
    );

    await askLoungeAssistant(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
  });

  it("should trim whitespace from the question", async () => {
    req.body.question = "  Recommend a chill song  ";
    mockLoungeQuery(createLounge());

    await askLoungeAssistant(req, res);

    expect(retrieveRelevantTracks).toHaveBeenCalledWith(
      "Recommend a chill song"
    );
  });

  it("should handle a lounge without a current track", async () => {
    mockLoungeQuery(
      createLounge({
        currentTrack: null,
        queue: [],
      })
    );

    await askLoungeAssistant(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(generateDJAssistantResponse).toHaveBeenCalledWith(
      expect.objectContaining({
        context: expect.objectContaining({
          lounge: expect.objectContaining({
            currentTrack: null,
            queue: [],
          }),
        }),
      })
    );

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      answer: "Try playing Blinding Lights next!",
      context: {
        currentTrack: null,
        queueCount: 0,
        retrievedTrackCount: 1,
      },
    });
  });

  it("should handle an empty relevant tracks result", async () => {
    retrieveRelevantTracks.mockResolvedValue([]);
    mockLoungeQuery(createLounge());

    await askLoungeAssistant(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(generateDJAssistantResponse).toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        context: expect.objectContaining({
          retrievedTrackCount: 0,
        }),
      })
    );
  });

  it("should format track context correctly", async () => {
    mockLoungeQuery(createLounge());

    await askLoungeAssistant(req, res);

    const assistantArgs = generateDJAssistantResponse.mock.calls[0][0];

    expect(assistantArgs.context.lounge.currentTrack).toEqual({
      id: track._id,
      title: track.title,
      artist: track.artist,
      genre: track.genre,
      bpm: track.bpm,
      camelotKey: track.camelotKey,
      energy: track.energy,
      valence: track.valence,
    });

    expect(assistantArgs.context.retrievedLibraryTracks[0]).toEqual({
      id: track._id,
      title: track.title,
      artist: track.artist,
      genre: track.genre,
      bpm: track.bpm,
      camelotKey: track.camelotKey,
      energy: track.energy,
      valence: track.valence,
    });
  });

  it("should handle lounge database errors", async () => {
    Lounge.findOne.mockImplementation(() => {
      throw new Error("Database error");
    });

    await askLoungeAssistant(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(retrieveRelevantTracks).not.toHaveBeenCalled();
  });

  it("should handle RAG retrieval errors", async () => {
    mockLoungeQuery(createLounge());
    retrieveRelevantTracks.mockRejectedValue(
      new Error("RAG retrieval failed")
    );

    await askLoungeAssistant(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(generateDJAssistantResponse).not.toHaveBeenCalled();
  });

  it("should handle Gemini assistant errors", async () => {
    mockLoungeQuery(createLounge());
    generateDJAssistantResponse.mockRejectedValue(
      new Error("Gemini API failed")
    );

    await askLoungeAssistant(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: "Unable to generate an AI response right now.",
    });
  });
});
