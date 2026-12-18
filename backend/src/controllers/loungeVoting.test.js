
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../models/Lounge.js", () => ({
  default: {
    findById: vi.fn(),
  },
}));

vi.mock("../models/Track.js", () => ({
  default: {
    exists: vi.fn(),
  },
}));

vi.mock("../models/QueueVote.js", () => ({
  default: {
    aggregate: vi.fn(),
    create: vi.fn(),
    deleteOne: vi.fn(),
    find: vi.fn(),
  },
}));

vi.mock("../models/LoungeMessage.js", () => ({
  default: {},
}));

import Lounge from "../models/Lounge.js";
import QueueVote from "../models/QueueVote.js";

import {
  voteForTrack,
  removeVote,
  getQueueVotes,
} from "./loungeController.js";

const HOST = "111111111111111111111111";
const LISTENER = "222222222222222222222222";
const LOUNGE_ID = "aaaaaaaaaaaaaaaaaaaaaaaa";
const TRACK_A = "bbbbbbbbbbbbbbbbbbbbbbbb";
const TRACK_B = "cccccccccccccccccccccccc";

function createLounge(overrides = {}) {
  return {
    _id: LOUNGE_ID,
    hostId: HOST,
    status: "active",
    participants: [
      { userId: HOST, role: "Host" },
      { userId: LISTENER, role: "Listener" },
    ],
    queue: [TRACK_A, TRACK_B],
    save: vi.fn().mockResolvedValue(true),
    ...overrides,
  };
}

function createRequest({
  userId = LISTENER,
  loungeId = LOUNGE_ID,
  trackId = TRACK_A,
} = {}) {
  return {
    params: { loungeId, trackId },
    body: { trackId },
    user: { id: userId },
    app: {
      get: vi.fn().mockReturnValue(null),
    },
  };
}

function createResponse() {
  const res = {};

  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);

  return res;
}

function mockFindVotes(votes) {
  QueueVote.find.mockImplementation(() => ({
    select: vi.fn().mockReturnThis(),
    lean: vi.fn().mockResolvedValue(votes),
  }));
}

beforeEach(() => {
  vi.clearAllMocks();
});

// ==========================================
// VOTE FOR TRACK
// ==========================================

describe("voteForTrack", () => {
  it("should record a vote for a queued track", async () => {
    const lounge = createLounge();

    Lounge.findById.mockResolvedValue(lounge);
    QueueVote.create.mockResolvedValue({});

    const req = createRequest();
    const res = createResponse();

    await voteForTrack(req, res);

    expect(QueueVote.create).toHaveBeenCalledWith({
      loungeId: LOUNGE_ID,
      trackId: TRACK_A,
      userId: LISTENER,
    });

    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: true,
        message: "Vote recorded successfully.",
      })
    );
  });

  it("should reject invalid lounge or track IDs", async () => {
    const req = createRequest({ loungeId: "invalid" });
    const res = createResponse();

    await voteForTrack(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(QueueVote.create).not.toHaveBeenCalled();
  });

  it("should return 404 when lounge does not exist", async () => {
    Lounge.findById.mockResolvedValue(null);

    const req = createRequest();
    const res = createResponse();

    await voteForTrack(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  it("should reject voting by a non-participant", async () => {
    Lounge.findById.mockResolvedValue(
      createLounge({
        participants: [{ userId: HOST, role: "Host" }],
      })
    );

    const req = createRequest({ userId: LISTENER });
    const res = createResponse();

    await voteForTrack(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(QueueVote.create).not.toHaveBeenCalled();
  });

  it("should reject voting for a track outside the queue", async () => {
    Lounge.findById.mockResolvedValue(
      createLounge({ queue: [TRACK_B] })
    );

    const req = createRequest({ trackId: TRACK_A });
    const res = createResponse();

    await voteForTrack(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(QueueVote.create).not.toHaveBeenCalled();
  });

  it("should reject duplicate votes with status 409", async () => {
    Lounge.findById.mockResolvedValue(createLounge());

    const duplicateError = new Error("Duplicate vote");
    duplicateError.code = 11000;

    QueueVote.create.mockRejectedValue(duplicateError);

    const req = createRequest();
    const res = createResponse();

    await voteForTrack(req, res);

    expect(res.status).toHaveBeenCalledWith(409);
  });

  it("should return 500 when vote creation fails unexpectedly", async () => {
    Lounge.findById.mockResolvedValue(createLounge());

    QueueVote.create.mockRejectedValue(
      new Error("Database error")
    );

    const req = createRequest();
    const res = createResponse();

    await voteForTrack(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
  });
});

// ==========================================
// REMOVE VOTE
// ==========================================

describe("removeVote", () => {
  it("should successfully remove the user's vote", async () => {
    Lounge.findById.mockResolvedValue(createLounge());

    QueueVote.deleteOne.mockResolvedValue({
      deletedCount: 1,
    });

    const req = createRequest();
    const res = createResponse();

    await removeVote(req, res);

    expect(QueueVote.deleteOne).toHaveBeenCalledWith({
      loungeId: LOUNGE_ID,
      trackId: TRACK_A,
      userId: LISTENER,
    });

    expect(res.status).toHaveBeenCalledWith(200);
  });

  it("should return 400 for invalid IDs", async () => {
    const req = createRequest({ trackId: "invalid" });
    const res = createResponse();

    await removeVote(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(QueueVote.deleteOne).not.toHaveBeenCalled();
  });

  it("should return 404 when lounge does not exist", async () => {
    Lounge.findById.mockResolvedValue(null);

    const req = createRequest();
    const res = createResponse();

    await removeVote(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  it("should reject a non-participant", async () => {
    Lounge.findById.mockResolvedValue(
      createLounge({
        participants: [{ userId: HOST, role: "Host" }],
      })
    );

    const req = createRequest({ userId: LISTENER });
    const res = createResponse();

    await removeVote(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(QueueVote.deleteOne).not.toHaveBeenCalled();
  });

  it("should return 404 when the user's vote does not exist", async () => {
    Lounge.findById.mockResolvedValue(createLounge());

    QueueVote.deleteOne.mockResolvedValue({
      deletedCount: 0,
    });

    const req = createRequest();
    const res = createResponse();

    await removeVote(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });
});

// ==========================================
// GET QUEUE VOTES
// ==========================================

describe("getQueueVotes", () => {
  it("should return vote counts and current user's voted tracks", async () => {
    Lounge.findById.mockResolvedValue(createLounge());

    QueueVote.aggregate.mockResolvedValue([
      { _id: TRACK_A, voteCount: 3 },
      { _id: TRACK_B, voteCount: 2 },
    ]);

    mockFindVotes([
      { trackId: TRACK_A },
    ]);

    const req = createRequest();
    const res = createResponse();

    await getQueueVotes(req, res);

    expect(QueueVote.aggregate).toHaveBeenCalled();

    expect(res.status).toHaveBeenCalledWith(200);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      voteCounts: {
        [TRACK_A]: 3,
        [TRACK_B]: 2,
      },
      myVotedTrackIds: [TRACK_A],
    });
  });

  it("should return empty vote data when nobody has voted", async () => {
    Lounge.findById.mockResolvedValue(createLounge());

    QueueVote.aggregate.mockResolvedValue([]);

    mockFindVotes([]);

    const req = createRequest();
    const res = createResponse();

    await getQueueVotes(req, res);

    expect(res.status).toHaveBeenCalledWith(200);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      voteCounts: {},
      myVotedTrackIds: [],
    });
  });

  it("should reject invalid lounge ID", async () => {
    const req = createRequest({ loungeId: "invalid" });
    const res = createResponse();

    await getQueueVotes(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(QueueVote.aggregate).not.toHaveBeenCalled();
  });

  it("should return 404 when lounge does not exist", async () => {
    Lounge.findById.mockResolvedValue(null);

    const req = createRequest();
    const res = createResponse();

    await getQueueVotes(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  it("should reject a non-participant", async () => {
    Lounge.findById.mockResolvedValue(
      createLounge({
        participants: [{ userId: HOST, role: "Host" }],
      })
    );

    const req = createRequest({ userId: LISTENER });
    const res = createResponse();

    await getQueueVotes(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(QueueVote.aggregate).not.toHaveBeenCalled();
  });
});
