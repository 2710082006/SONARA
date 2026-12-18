
import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../models/Lounge.js", () => ({
  default: {
    findById: vi.fn(),
    findOne: vi.fn(),
    create: vi.fn(),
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
  default: {
    find: vi.fn(),
  },
}));

import Lounge from "../models/Lounge.js";
import Track from "../models/Track.js";
import QueueVote from "../models/QueueVote.js";
import LoungeMessage from "../models/LoungeMessage.js";

import {
  createLounge as createLoungeController,
  joinLounge,
  getLoungeById,
  getLoungeQueue,
  addTrackToQueue,
  removeTrackFromQueue,
  playNextTrack,
  endLounge,
  voteForTrack,
  removeVote,
  getQueueVotes,
  reorderQueueByVotes,
  getLoungeMessages,
  updateParticipantRole,
} from "./loungeController.js";

const HOST = "111111111111111111111111";
const LISTENER = "222222222222222222222222";
const CODJ = "333333333333333333333333";
const UNKNOWN = "444444444444444444444444";

const LOUNGE_ID = "aaaaaaaaaaaaaaaaaaaaaaaa";
const TRACK_A = "bbbbbbbbbbbbbbbbbbbbbbbb";
const TRACK_B = "cccccccccccccccccccccccc";
const TRACK_C = "dddddddddddddddddddddddd";

function createLounge({
  hostId = HOST,
  status = "active",
  queue = [],
  currentTrack = null,
  participants = [
    { userId: HOST, role: "Host" },
    { userId: LISTENER, role: "Listener" },
    { userId: CODJ, role: "Co-DJ" },
  ],
} = {}) {
  return {
    _id: LOUNGE_ID,
    hostId,
    status,
    queue: [...queue],
    currentTrack,
    participants,
    save: vi.fn().mockResolvedValue(true),
    populate: vi.fn().mockResolvedValue(undefined),
  };
}

function createRequest(userId, {
  loungeId = LOUNGE_ID,
  trackId,
  body = {},
} = {}) {
  return {
    params: { loungeId, trackId },
    body,
    user: { id: userId },
    query: {},
    app: {
      get: vi.fn().mockReturnValue(null),
    },
  };
}

function createResponse() {
  return {
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
  };
}

function mockQuery(value) {
  return {
    populate: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    sort: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    lean: vi.fn().mockResolvedValue(value),
    then: (resolve, reject) =>
      Promise.resolve(value).then(resolve, reject),
  };
}

function createSocketMock() {
  return {
    to: vi.fn().mockReturnThis(),
    emit: vi.fn(),
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("createLounge", () => {
  it("creates a lounge successfully", async () => {
    const lounge = { _id: LOUNGE_ID };
    Lounge.create.mockResolvedValue(lounge);

    const req = createRequest(HOST, {
      body: { name: "  Test Lounge  " },
    });
    const res = createResponse();

    await createLoungeController(req, res);

    expect(Lounge.create).toHaveBeenCalledWith({
      name: "Test Lounge",
      hostId: HOST,
      participants: [{ userId: HOST, role: "Host" }],
      status: "active",
      queue: [],
    });

    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: true,
        lounge,
      })
    );
  });

  it.each(["", "AB", "A".repeat(61), 123, null, undefined])(
    "rejects invalid lounge name: %s",
    async (name) => {
      const req = createRequest(HOST, {
        body: { name },
      });
      const res = createResponse();

      await createLoungeController(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(Lounge.create).not.toHaveBeenCalled();
    }
  );

  it("handles database errors", async () => {
    Lounge.create.mockRejectedValue(new Error("Database error"));

    const req = createRequest(HOST, {
      body: { name: "Test Lounge" },
    });
    const res = createResponse();

    const spy = vi.spyOn(console, "error").mockImplementation(() => {});

    await createLoungeController(req, res);

    expect(res.status).toHaveBeenCalledWith(500);

    spy.mockRestore();
  });
});

describe("joinLounge", () => {
  it("joins an active lounge using normalized invite code", async () => {
  const lounge = createLounge({
    participants: [
      { userId: HOST, role: "Host" },
    ],
  });

  Lounge.findOne.mockResolvedValue(lounge);

  const req = createRequest(LISTENER, {
    body: { inviteCode: "  abc123  " },
  });

  const res = createResponse();

  await joinLounge(req, res);

  expect(Lounge.findOne).toHaveBeenCalledWith({
    inviteCode: "ABC123",
    status: "active",
  });

  expect(lounge.participants).toContainEqual({
    userId: LISTENER,
    role: "Listener",
  });

  expect(lounge.save).toHaveBeenCalledOnce();
  expect(res.status).toHaveBeenCalledWith(200);
});

  it("rejects missing invite code", async () => {
    const req = createRequest(LISTENER, {
      body: { inviteCode: "  " },
    });
    const res = createResponse();

    await joinLounge(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(Lounge.findOne).not.toHaveBeenCalled();
  });

  it("rejects non-string invite code", async () => {
    const req = createRequest(LISTENER, {
      body: { inviteCode: 123 },
    });
    const res = createResponse();

    await joinLounge(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  it("returns 404 when lounge is not found", async () => {
    Lounge.findOne.mockResolvedValue(null);

    const req = createRequest(LISTENER, {
      body: { inviteCode: "ABC123" },
    });
    const res = createResponse();

    await joinLounge(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  it("does not add an existing participant twice", async () => {
    const lounge = createLounge();
    Lounge.findOne.mockResolvedValue(lounge);

    const req = createRequest(HOST, {
      body: { inviteCode: "ABC123" },
    });
    const res = createResponse();

    await joinLounge(req, res);

    expect(lounge.save).not.toHaveBeenCalled();
    expect(lounge.participants).toHaveLength(3);
    expect(res.status).toHaveBeenCalledWith(200);
  });

  it("handles database errors", async () => {
    Lounge.findOne.mockRejectedValue(new Error("Database error"));

    const req = createRequest(LISTENER, {
      body: { inviteCode: "ABC123" },
    });
    const res = createResponse();

    const spy = vi.spyOn(console, "error").mockImplementation(() => {});

    await joinLounge(req, res);

    expect(res.status).toHaveBeenCalledWith(500);

    spy.mockRestore();
  });
});

describe("getLoungeById", () => {
  it("returns lounge details to a participant", async () => {
    const lounge = createLounge();
    Lounge.findById.mockReturnValue(mockQuery(lounge));

    const req = createRequest(HOST);
    const res = createResponse();

    await getLoungeById(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      lounge,
    });
  });

  it("rejects invalid lounge ID", async () => {
    const req = createRequest(HOST, { loungeId: "invalid" });
    const res = createResponse();

    await getLoungeById(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(Lounge.findById).not.toHaveBeenCalled();
  });

  it("returns 404 when lounge does not exist", async () => {
    Lounge.findById.mockReturnValue(mockQuery(null));

    const req = createRequest(HOST);
    const res = createResponse();

    await getLoungeById(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  it("rejects non-participants", async () => {
    Lounge.findById.mockReturnValue(mockQuery(createLounge()));

    const req = createRequest(UNKNOWN);
    const res = createResponse();

    await getLoungeById(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
  });

  it("handles database errors", async () => {
    Lounge.findById.mockReturnValue({
      populate: vi.fn().mockImplementation(() => {
        throw new Error("Database error");
      }),
    });

    const req = createRequest(HOST);
    const res = createResponse();

    const spy = vi.spyOn(console, "error").mockImplementation(() => {});

    await getLoungeById(req, res);

    expect(res.status).toHaveBeenCalledWith(500);

    spy.mockRestore();
  });
});

describe("getLoungeQueue", () => {
  it("returns queue to a participant", async () => {
    const lounge = createLounge({ queue: [TRACK_A] });
    Lounge.findById.mockReturnValue(mockQuery(lounge));

    const req = createRequest(HOST);
    const res = createResponse();

    await getLoungeQueue(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      loungeId: LOUNGE_ID,
      currentTrack: null,
      queue: [TRACK_A],
    });
  });

  it("rejects invalid lounge ID", async () => {
    const req = createRequest(HOST, { loungeId: "invalid" });
    const res = createResponse();

    await getLoungeQueue(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  it("returns 404 for missing lounge", async () => {
    Lounge.findById.mockReturnValue(mockQuery(null));

    const req = createRequest(HOST);
    const res = createResponse();

    await getLoungeQueue(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  it("rejects non-participants", async () => {
    Lounge.findById.mockReturnValue(mockQuery(createLounge()));

    const req = createRequest(UNKNOWN);
    const res = createResponse();

    await getLoungeQueue(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
  });

  it("handles database errors", async () => {
    Lounge.findById.mockReturnValue({
      populate: vi.fn().mockImplementation(() => {
        throw new Error("Database error");
      }),
    });

    const req = createRequest(HOST);
    const res = createResponse();

    const spy = vi.spyOn(console, "error").mockImplementation(() => {});

    await getLoungeQueue(req, res);

    expect(res.status).toHaveBeenCalledWith(500);

    spy.mockRestore();
  });
});

describe("addTrackToQueue", () => {
  it("allows a participant to add a valid track", async () => {
    const lounge = createLounge();

    Lounge.findById.mockResolvedValue(lounge);
    Track.exists.mockResolvedValue({ _id: TRACK_A });

    const req = createRequest(LISTENER, {
      body: { trackId: TRACK_A },
    });
    const res = createResponse();

    await addTrackToQueue(req, res);

    expect(lounge.queue).toContain(TRACK_A);
    expect(lounge.save).toHaveBeenCalledOnce();
    expect(lounge.populate).toHaveBeenCalledWith("queue");
    expect(lounge.populate).toHaveBeenCalledWith("currentTrack");
    expect(res.status).toHaveBeenCalledWith(200);
  });

  it("emits queue update when socket server exists", async () => {
    const lounge = createLounge();
    const io = createSocketMock();

    Lounge.findById.mockResolvedValue(lounge);
    Track.exists.mockResolvedValue({ _id: TRACK_A });

    const req = createRequest(HOST, {
      body: { trackId: TRACK_A },
    });
    req.app.get.mockReturnValue(io);

    const res = createResponse();

    await addTrackToQueue(req, res);

    expect(io.to).toHaveBeenCalledWith(`lounge:${LOUNGE_ID}`);
    expect(io.emit).toHaveBeenCalledWith(
      "lounge.queue.update",
      expect.objectContaining({
        loungeId: LOUNGE_ID,
        reason: "queue_updated",
      })
    );
  });

  it("rejects invalid lounge ID", async () => {
    const req = createRequest(HOST, {
      loungeId: "invalid",
      body: { trackId: TRACK_A },
    });
    const res = createResponse();

    await addTrackToQueue(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  it("rejects invalid track ID", async () => {
    const req = createRequest(HOST, {
      body: { trackId: "invalid" },
    });
    const res = createResponse();

    await addTrackToQueue(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  it("returns 404 when lounge is missing or ended", async () => {
    Lounge.findById.mockResolvedValue(null);

    const req = createRequest(HOST, {
      body: { trackId: TRACK_A },
    });
    const res = createResponse();

    await addTrackToQueue(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  it("rejects non-participants", async () => {
    Lounge.findById.mockResolvedValue(createLounge());

    const req = createRequest(UNKNOWN, {
      body: { trackId: TRACK_A },
    });
    const res = createResponse();

    await addTrackToQueue(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
  });

  it("returns 404 when track does not exist", async () => {
    const lounge = createLounge();

    Lounge.findById.mockResolvedValue(lounge);
    Track.exists.mockResolvedValue(null);

    const req = createRequest(HOST, {
      body: { trackId: TRACK_A },
    });
    const res = createResponse();

    await addTrackToQueue(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(lounge.save).not.toHaveBeenCalled();
  });

  it("handles database errors", async () => {
    Lounge.findById.mockRejectedValue(new Error("Database error"));

    const req = createRequest(HOST, {
      body: { trackId: TRACK_A },
    });
    const res = createResponse();

    const spy = vi.spyOn(console, "error").mockImplementation(() => {});

    await addTrackToQueue(req, res);

    expect(res.status).toHaveBeenCalledWith(500);

    spy.mockRestore();
  });
});

describe("removeTrackFromQueue", () => {
  it("allows Co-DJ to remove a queued track", async () => {
    const lounge = createLounge({
      queue: [TRACK_A, TRACK_B],
    });

    Lounge.findById.mockResolvedValue(lounge);

    const req = createRequest(CODJ, { trackId: TRACK_A });
    const res = createResponse();

    await removeTrackFromQueue(req, res);

    expect(lounge.queue).toEqual([TRACK_B]);
    expect(lounge.save).toHaveBeenCalledOnce();
    expect(res.status).toHaveBeenCalledWith(200);
  });

  it("allows host to remove a queued track", async () => {
    const lounge = createLounge({ queue: [TRACK_A] });
    Lounge.findById.mockResolvedValue(lounge);

    const req = createRequest(HOST, { trackId: TRACK_A });
    const res = createResponse();

    await removeTrackFromQueue(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
  });

  it("emits queue update when socket server exists", async () => {
    const lounge = createLounge({ queue: [TRACK_A] });
    const io = createSocketMock();

    Lounge.findById.mockResolvedValue(lounge);

    const req = createRequest(HOST, { trackId: TRACK_A });
    req.app.get.mockReturnValue(io);

    const res = createResponse();

    await removeTrackFromQueue(req, res);

    expect(io.emit).toHaveBeenCalledWith(
      "lounge.queue.update",
      expect.objectContaining({ loungeId: LOUNGE_ID })
    );
  });

  it("prevents Listener from removing tracks", async () => {
    const lounge = createLounge({ queue: [TRACK_A] });
    Lounge.findById.mockResolvedValue(lounge);

    const req = createRequest(LISTENER, { trackId: TRACK_A });
    const res = createResponse();

    await removeTrackFromQueue(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(lounge.save).not.toHaveBeenCalled();
  });

  it("returns 404 when track is not queued", async () => {
    const lounge = createLounge({ queue: [TRACK_A] });
    Lounge.findById.mockResolvedValue(lounge);

    const req = createRequest(HOST, { trackId: TRACK_B });
    const res = createResponse();

    await removeTrackFromQueue(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  it("rejects invalid IDs", async () => {
    const req = createRequest(HOST, {
      loungeId: "invalid",
      trackId: TRACK_A,
    });
    const res = createResponse();

    await removeTrackFromQueue(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  it("returns 404 for missing lounge", async () => {
    Lounge.findById.mockResolvedValue(null);

    const req = createRequest(HOST, { trackId: TRACK_A });
    const res = createResponse();

    await removeTrackFromQueue(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  it("rejects ended lounge", async () => {
    Lounge.findById.mockResolvedValue(
      createLounge({ status: "ended" })
    );

    const req = createRequest(HOST, { trackId: TRACK_A });
    const res = createResponse();

    await removeTrackFromQueue(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  it("handles database errors", async () => {
    Lounge.findById.mockRejectedValue(new Error("Database error"));

    const req = createRequest(HOST, { trackId: TRACK_A });
    const res = createResponse();

    const spy = vi.spyOn(console, "error").mockImplementation(() => {});

    await removeTrackFromQueue(req, res);

    expect(res.status).toHaveBeenCalledWith(500);

    spy.mockRestore();
  });
});

describe("playNextTrack", () => {
  it("moves first queued track to currentTrack", async () => {
    const lounge = createLounge({
      queue: [TRACK_A, TRACK_B],
    });

    Lounge.findById.mockResolvedValue(lounge);

    const req = createRequest(HOST);
    const res = createResponse();

    await playNextTrack(req, res);

    expect(String(lounge.currentTrack)).toBe(TRACK_A);
    expect(lounge.queue).toEqual([TRACK_B]);
    expect(lounge.save).toHaveBeenCalledOnce();
    expect(res.status).toHaveBeenCalledWith(200);
  });

  it("emits queue update when socket server exists", async () => {
    const lounge = createLounge({ queue: [TRACK_A] });
    const io = createSocketMock();

    Lounge.findById.mockResolvedValue(lounge);

    const req = createRequest(HOST);
    req.app.get.mockReturnValue(io);

    const res = createResponse();

    await playNextTrack(req, res);

    expect(io.emit).toHaveBeenCalledWith(
      "lounge.queue.update",
      expect.objectContaining({ loungeId: LOUNGE_ID })
    );
  });

  it("rejects non-host users", async () => {
    const lounge = createLounge({ queue: [TRACK_A] });
    Lounge.findById.mockResolvedValue(lounge);

    const req = createRequest(LISTENER);
    const res = createResponse();

    await playNextTrack(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(lounge.save).not.toHaveBeenCalled();
  });

  it("rejects empty queue", async () => {
    const lounge = createLounge();
    Lounge.findById.mockResolvedValue(lounge);

    const req = createRequest(HOST);
    const res = createResponse();

    await playNextTrack(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  it("rejects invalid lounge ID", async () => {
    const req = createRequest(HOST, { loungeId: "invalid" });
    const res = createResponse();

    await playNextTrack(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  it("returns 404 for missing lounge", async () => {
    Lounge.findById.mockResolvedValue(null);

    const req = createRequest(HOST);
    const res = createResponse();

    await playNextTrack(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  it("rejects ended lounge", async () => {
    Lounge.findById.mockResolvedValue(
      createLounge({ status: "ended", queue: [TRACK_A] })
    );

    const req = createRequest(HOST);
    const res = createResponse();

    await playNextTrack(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  it("handles database errors", async () => {
    Lounge.findById.mockRejectedValue(new Error("Database error"));

    const req = createRequest(HOST);
    const res = createResponse();

    const spy = vi.spyOn(console, "error").mockImplementation(() => {});

    await playNextTrack(req, res);

    expect(res.status).toHaveBeenCalledWith(500);

    spy.mockRestore();
  });
});

describe("endLounge", () => {
  it("ends lounge and emits socket event", async () => {
    const lounge = createLounge();
    const io = createSocketMock();

    Lounge.findById.mockResolvedValue(lounge);

    const req = createRequest(HOST);
    req.app.get.mockReturnValue(io);

    const res = createResponse();

    await endLounge(req, res);

    expect(lounge.status).toBe("ended");
    expect(lounge.save).toHaveBeenCalledOnce();
    expect(io.to).toHaveBeenCalledWith(`lounge:${LOUNGE_ID}`);
    expect(io.emit).toHaveBeenCalledWith(
      "lounge.ended",
      expect.objectContaining({
        loungeId: LOUNGE_ID,
        status: "ended",
      })
    );
    expect(res.status).toHaveBeenCalledWith(200);
  });

  it("ends lounge without socket server", async () => {
    const lounge = createLounge();
    Lounge.findById.mockResolvedValue(lounge);

    const req = createRequest(HOST);
    const res = createResponse();

    await endLounge(req, res);

    expect(lounge.status).toBe("ended");
    expect(res.status).toHaveBeenCalledWith(200);
  });

  it("rejects invalid lounge ID", async () => {
    const req = createRequest(HOST, { loungeId: "invalid" });
    const res = createResponse();

    await endLounge(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  it("returns 404 when lounge does not exist", async () => {
    Lounge.findById.mockResolvedValue(null);

    const req = createRequest(HOST);
    const res = createResponse();

    await endLounge(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  it("rejects non-host", async () => {
    Lounge.findById.mockResolvedValue(createLounge());

    const req = createRequest(LISTENER);
    const res = createResponse();

    await endLounge(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
  });

  it("returns success if lounge has already ended", async () => {
    const lounge = createLounge({ status: "ended" });
    Lounge.findById.mockResolvedValue(lounge);

    const req = createRequest(HOST);
    const res = createResponse();

    await endLounge(req, res);

    expect(lounge.save).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(200);
  });

  it("handles database errors", async () => {
    Lounge.findById.mockRejectedValue(new Error("Database error"));

    const req = createRequest(HOST);
    const res = createResponse();

    const spy = vi.spyOn(console, "error").mockImplementation(() => {});

    await endLounge(req, res);

    expect(res.status).toHaveBeenCalledWith(500);

    spy.mockRestore();
  });
});

describe("voteForTrack", () => {
  it("records vote and emits updated counts", async () => {
    const lounge = createLounge({ queue: [TRACK_A] });
    const io = createSocketMock();

    Lounge.findById.mockResolvedValue(lounge);
    QueueVote.create.mockResolvedValue({});
    QueueVote.aggregate.mockResolvedValue([
      { _id: TRACK_A, count: 2 },
    ]);

    const req = createRequest(LISTENER, {
      body: { trackId: TRACK_A },
    });
    req.app.get.mockReturnValue(io);

    const res = createResponse();

    await voteForTrack(req, res);

    expect(QueueVote.create).toHaveBeenCalledWith({
      loungeId: LOUNGE_ID,
      trackId: TRACK_A,
      userId: LISTENER,
    });

    expect(io.emit).toHaveBeenCalledWith(
      "lounge.votes.update",
      expect.objectContaining({
        voteCounts: { [TRACK_A]: 2 },
      })
    );

    expect(res.status).toHaveBeenCalledWith(201);
  });

  it("records vote without socket server", async () => {
    Lounge.findById.mockResolvedValue(
      createLounge({ queue: [TRACK_A] })
    );
    QueueVote.create.mockResolvedValue({});

    const req = createRequest(LISTENER, {
      body: { trackId: TRACK_A },
    });
    const res = createResponse();

    await voteForTrack(req, res);

    expect(res.status).toHaveBeenCalledWith(201);
    expect(QueueVote.aggregate).not.toHaveBeenCalled();
  });

  it("rejects invalid lounge ID", async () => {
    const req = createRequest(LISTENER, {
      loungeId: "invalid",
      body: { trackId: TRACK_A },
    });
    const res = createResponse();

    await voteForTrack(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  it("rejects invalid track ID", async () => {
    const req = createRequest(LISTENER, {
      body: { trackId: "invalid" },
    });
    const res = createResponse();

    await voteForTrack(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  it("returns 404 for missing lounge", async () => {
    Lounge.findById.mockResolvedValue(null);

    const req = createRequest(LISTENER, {
      body: { trackId: TRACK_A },
    });
    const res = createResponse();

    await voteForTrack(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  it("rejects non-participants", async () => {
    Lounge.findById.mockResolvedValue(createLounge());

    const req = createRequest(UNKNOWN, {
      body: { trackId: TRACK_A },
    });
    const res = createResponse();

    await voteForTrack(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
  });

  it("rejects tracks outside the queue", async () => {
    Lounge.findById.mockResolvedValue(createLounge());

    const req = createRequest(LISTENER, {
      body: { trackId: TRACK_A },
    });
    const res = createResponse();

    await voteForTrack(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(QueueVote.create).not.toHaveBeenCalled();
  });

  it("returns 409 for duplicate votes", async () => {
    Lounge.findById.mockResolvedValue(
      createLounge({ queue: [TRACK_A] })
    );
    QueueVote.create.mockRejectedValue({ code: 11000 });

    const req = createRequest(LISTENER, {
      body: { trackId: TRACK_A },
    });
    const res = createResponse();

    await voteForTrack(req, res);

    expect(res.status).toHaveBeenCalledWith(409);
  });

  it("handles database errors", async () => {
    Lounge.findById.mockRejectedValue(new Error("Database error"));

    const req = createRequest(LISTENER, {
      body: { trackId: TRACK_A },
    });
    const res = createResponse();

    const spy = vi.spyOn(console, "error").mockImplementation(() => {});

    await voteForTrack(req, res);

    expect(res.status).toHaveBeenCalledWith(500);

    spy.mockRestore();
  });
});

describe("removeVote", () => {
  it("removes vote and emits updated counts", async () => {
    const lounge = createLounge();
    const io = createSocketMock();

    Lounge.findById.mockResolvedValue(lounge);
    QueueVote.deleteOne.mockResolvedValue({ deletedCount: 1 });
    QueueVote.aggregate.mockResolvedValue([
      { _id: TRACK_A, count: 1 },
    ]);

    const req = createRequest(LISTENER, { trackId: TRACK_A });
    req.app.get.mockReturnValue(io);

    const res = createResponse();

    await removeVote(req, res);

    expect(QueueVote.deleteOne).toHaveBeenCalledWith({
      loungeId: LOUNGE_ID,
      trackId: TRACK_A,
      userId: LISTENER,
    });

    expect(io.emit).toHaveBeenCalledWith(
      "lounge.votes.update",
      expect.objectContaining({
        voteCounts: { [TRACK_A]: 1 },
      })
    );

    expect(res.status).toHaveBeenCalledWith(200);
  });

  it("removes vote without socket server", async () => {
    Lounge.findById.mockResolvedValue(createLounge());
    QueueVote.deleteOne.mockResolvedValue({ deletedCount: 1 });

    const req = createRequest(LISTENER, { trackId: TRACK_A });
    const res = createResponse();

    await removeVote(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(QueueVote.aggregate).not.toHaveBeenCalled();
  });

  it("rejects invalid IDs", async () => {
    const req = createRequest(LISTENER, {
      loungeId: "invalid",
      trackId: TRACK_A,
    });
    const res = createResponse();

    await removeVote(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  it("returns 404 for missing lounge", async () => {
    Lounge.findById.mockResolvedValue(null);

    const req = createRequest(LISTENER, { trackId: TRACK_A });
    const res = createResponse();

    await removeVote(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  it("returns 404 for non-participant", async () => {
    Lounge.findById.mockResolvedValue(createLounge());

    const req = createRequest(UNKNOWN, { trackId: TRACK_A });
    const res = createResponse();

    await removeVote(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  it("returns 404 when vote does not exist", async () => {
    Lounge.findById.mockResolvedValue(createLounge());
    QueueVote.deleteOne.mockResolvedValue({ deletedCount: 0 });

    const req = createRequest(LISTENER, { trackId: TRACK_A });
    const res = createResponse();

    await removeVote(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  it("handles database errors", async () => {
    Lounge.findById.mockRejectedValue(new Error("Database error"));

    const req = createRequest(LISTENER, { trackId: TRACK_A });
    const res = createResponse();

    const spy = vi.spyOn(console, "error").mockImplementation(() => {});

    await removeVote(req, res);

    expect(res.status).toHaveBeenCalledWith(500);

    spy.mockRestore();
  });
});

describe("getQueueVotes", () => {
  it("returns vote counts and current user's votes", async () => {
    const lounge = createLounge();
    Lounge.findById.mockResolvedValue(lounge);

    QueueVote.aggregate.mockResolvedValue([
      { _id: TRACK_A, voteCount: 3 },
    ]);

    QueueVote.find
      .mockReturnValueOnce({
        select: vi.fn().mockReturnValue({
          lean: vi.fn().mockResolvedValue([
            { trackId: TRACK_A, userId: LISTENER },
          ]),
        }),
      })
      .mockReturnValueOnce({
        select: vi.fn().mockReturnValue({
          lean: vi.fn().mockResolvedValue([
            { trackId: TRACK_A },
          ]),
        }),
      });

    const req = createRequest(LISTENER);
    const res = createResponse();

    const spy = vi.spyOn(console, "log").mockImplementation(() => {});

    await getQueueVotes(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      voteCounts: { [TRACK_A]: 3 },
      myVotedTrackIds: [TRACK_A],
    });

    expect(QueueVote.find).toHaveBeenCalledTimes(2);

    spy.mockRestore();
  });

  it("rejects invalid lounge ID", async () => {
    const req = createRequest(HOST, { loungeId: "invalid" });
    const res = createResponse();

    await getQueueVotes(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  it("returns 404 when lounge does not exist", async () => {
    Lounge.findById.mockResolvedValue(null);

    const req = createRequest(HOST);
    const res = createResponse();

    await getQueueVotes(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  it("rejects non-participants", async () => {
    Lounge.findById.mockResolvedValue(createLounge());

    const req = createRequest(UNKNOWN);
    const res = createResponse();

    await getQueueVotes(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
  });

  it("handles database errors", async () => {
    Lounge.findById.mockRejectedValue(new Error("Database error"));

    const req = createRequest(HOST);
    const res = createResponse();

    const spy = vi.spyOn(console, "error").mockImplementation(() => {});

    await getQueueVotes(req, res);

    expect(res.status).toHaveBeenCalledWith(500);

    spy.mockRestore();
  });
});

describe("reorderQueueByVotes", () => {
  it("sorts tracks by vote count in descending order", async () => {
    const lounge = createLounge({
      queue: [TRACK_A, TRACK_B, TRACK_C],
    });

    Lounge.findById.mockResolvedValue(lounge);
    QueueVote.aggregate.mockResolvedValue([
      { _id: TRACK_A, voteCount: 2 },
      { _id: TRACK_B, voteCount: 5 },
      { _id: TRACK_C, voteCount: 1 },
    ]);

    const req = createRequest(HOST);
    const res = createResponse();

    await reorderQueueByVotes(req, res);

    expect(lounge.queue).toEqual([
      TRACK_B,
      TRACK_A,
      TRACK_C,
    ]);

    expect(lounge.save).toHaveBeenCalledOnce();
    expect(res.status).toHaveBeenCalledWith(200);
  });

  it("preserves original order when votes are tied", async () => {
    const lounge = createLounge({
      queue: [TRACK_A, TRACK_B, TRACK_C],
    });

    Lounge.findById.mockResolvedValue(lounge);
    QueueVote.aggregate.mockResolvedValue([
      { _id: TRACK_A, voteCount: 3 },
      { _id: TRACK_B, voteCount: 3 },
    ]);

    const req = createRequest(HOST);
    const res = createResponse();

    await reorderQueueByVotes(req, res);

    expect(lounge.queue).toEqual([
      TRACK_A,
      TRACK_B,
      TRACK_C,
    ]);
  });

  it("emits queue update with vote_reorder reason", async () => {
    const lounge = createLounge({ queue: [TRACK_A] });
    const io = createSocketMock();

    Lounge.findById.mockResolvedValue(lounge);
    QueueVote.aggregate.mockResolvedValue([]);

    const req = createRequest(HOST);
    req.app.get.mockReturnValue(io);

    const res = createResponse();

    await reorderQueueByVotes(req, res);

    expect(io.emit).toHaveBeenCalledWith(
      "lounge.queue.update",
      expect.objectContaining({
        reason: "vote_reorder",
      })
    );
  });

  it("prevents Listener from reordering", async () => {
    Lounge.findById.mockResolvedValue(
      createLounge({ queue: [TRACK_A] })
    );

    const req = createRequest(LISTENER);
    const res = createResponse();

    await reorderQueueByVotes(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
  });

  it("rejects invalid lounge ID", async () => {
    const req = createRequest(HOST, { loungeId: "invalid" });
    const res = createResponse();

    await reorderQueueByVotes(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  it("returns 404 when lounge does not exist", async () => {
    Lounge.findById.mockResolvedValue(null);

    const req = createRequest(HOST);
    const res = createResponse();

    await reorderQueueByVotes(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  it("rejects ended lounge", async () => {
    Lounge.findById.mockResolvedValue(
      createLounge({ status: "ended" })
    );

    const req = createRequest(HOST);
    const res = createResponse();

    await reorderQueueByVotes(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  it("handles aggregation errors", async () => {
    Lounge.findById.mockResolvedValue(
      createLounge({ queue: [TRACK_A] })
    );

    QueueVote.aggregate.mockRejectedValue(
      new Error("Aggregation failed")
    );

    const req = createRequest(HOST);
    const res = createResponse();

    const spy = vi.spyOn(console, "error").mockImplementation(() => {});

    await reorderQueueByVotes(req, res);

    expect(res.status).toHaveBeenCalledWith(500);

    spy.mockRestore();
  });
});

describe("getLoungeMessages", () => {
  it("returns messages in chronological order", async () => {
    Lounge.findById.mockReturnValue(
      mockQuery(createLounge())
    );

    const messages = [
      { _id: "3", createdAt: 3 },
      { _id: "2", createdAt: 2 },
      { _id: "1", createdAt: 1 },
    ];

    const sort = vi.fn().mockReturnThis();
    const limit = vi.fn().mockReturnThis();

    LoungeMessage.find.mockReturnValue({
      sort,
      limit,
      lean: vi.fn().mockResolvedValue(messages),
    });

    const req = createRequest(HOST);
    req.query = { limit: "20" };

    const res = createResponse();

    await getLoungeMessages(req, res);

    expect(LoungeMessage.find).toHaveBeenCalledWith({
      loungeId: LOUNGE_ID,
    });

    expect(sort).toHaveBeenCalledWith({ createdAt: -1 });
    expect(limit).toHaveBeenCalledWith(20);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      messages: [
        { _id: "1", createdAt: 1 },
        { _id: "2", createdAt: 2 },
        { _id: "3", createdAt: 3 },
      ],
    });
  });

  it("uses default limit of 50 for invalid limit", async () => {
    Lounge.findById.mockReturnValue(
      mockQuery(createLounge())
    );

    const limit = vi.fn().mockReturnThis();

    LoungeMessage.find.mockReturnValue({
      sort: vi.fn().mockReturnThis(),
      limit,
      lean: vi.fn().mockResolvedValue([]),
    });

    const req = createRequest(HOST);
    req.query = { limit: "invalid" };

    const res = createResponse();

    await getLoungeMessages(req, res);

    expect(limit).toHaveBeenCalledWith(50);
  });

  it("uses default limit when limit is missing", async () => {
    Lounge.findById.mockReturnValue(
      mockQuery(createLounge())
    );

    const limit = vi.fn().mockReturnThis();

    LoungeMessage.find.mockReturnValue({
      sort: vi.fn().mockReturnThis(),
      limit,
      lean: vi.fn().mockResolvedValue([]),
    });

    const req = createRequest(HOST);
    const res = createResponse();

    await getLoungeMessages(req, res);

    expect(limit).toHaveBeenCalledWith(50);
  });

  it("clamps limit to maximum 100", async () => {
    Lounge.findById.mockReturnValue(
      mockQuery(createLounge())
    );

    const limit = vi.fn().mockReturnThis();

    LoungeMessage.find.mockReturnValue({
      sort: vi.fn().mockReturnThis(),
      limit,
      lean: vi.fn().mockResolvedValue([]),
    });

    const req = createRequest(HOST);
    req.query = { limit: "500" };

    const res = createResponse();

    await getLoungeMessages(req, res);

    expect(limit).toHaveBeenCalledWith(100);
  });

  it("clamps limit to minimum 1", async () => {
    Lounge.findById.mockReturnValue(
      mockQuery(createLounge())
    );

    const limit = vi.fn().mockReturnThis();

    LoungeMessage.find.mockReturnValue({
      sort: vi.fn().mockReturnThis(),
      limit,
      lean: vi.fn().mockResolvedValue([]),
    });

    const req = createRequest(HOST);
    req.query = { limit: "0" };

    const res = createResponse();

    await getLoungeMessages(req, res);

    expect(limit).toHaveBeenCalledWith(1);
  });

  it("rejects invalid lounge ID", async () => {
    const req = createRequest(HOST, { loungeId: "invalid" });
    const res = createResponse();

    await getLoungeMessages(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  it("returns 404 when lounge does not exist", async () => {
    Lounge.findById.mockReturnValue(mockQuery(null));

    const req = createRequest(HOST);
    const res = createResponse();

    await getLoungeMessages(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  it("rejects non-participants", async () => {
    Lounge.findById.mockReturnValue(
      mockQuery(createLounge())
    );

    const req = createRequest(UNKNOWN);
    const res = createResponse();

    await getLoungeMessages(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(LoungeMessage.find).not.toHaveBeenCalled();
  });

  it("handles database errors", async () => {
    Lounge.findById.mockReturnValue({
      select: vi.fn().mockImplementation(() => {
        throw new Error("Database error");
      }),
    });

    const req = createRequest(HOST);
    const res = createResponse();

    const spy = vi.spyOn(console, "error").mockImplementation(() => {});

    await getLoungeMessages(req, res);

    expect(res.status).toHaveBeenCalledWith(500);

    spy.mockRestore();
  });
});

describe("updateParticipantRole", () => {
  it("updates participant role and emits socket event", async () => {
    const lounge = createLounge();
    const io = createSocketMock();

    Lounge.findById.mockResolvedValue(lounge);

    const req = createRequest(HOST);
    req.params.participantId = LISTENER;
    req.body = { role: "Co-DJ" };
    req.app.get.mockReturnValue(io);

    const res = createResponse();

    await updateParticipantRole(req, res);

    expect(lounge.participants[1].role).toBe("Co-DJ");
    expect(lounge.save).toHaveBeenCalledOnce();

    expect(io.to).toHaveBeenCalledWith(`lounge:${LOUNGE_ID}`);

    expect(io.emit).toHaveBeenCalledWith(
      "lounge.participant.role.updated",
      {
        loungeId: LOUNGE_ID,
        participantId: LISTENER,
        role: "Co-DJ",
      }
    );

    expect(res.status).toHaveBeenCalledWith(200);
  });

  it("updates role without socket server", async () => {
    const lounge = createLounge();
    Lounge.findById.mockResolvedValue(lounge);

    const req = createRequest(HOST);
    req.params.participantId = LISTENER;
    req.body = { role: "Listener" };

    const res = createResponse();

    await updateParticipantRole(req, res);

    expect(lounge.participants[1].role).toBe("Listener");
    expect(res.status).toHaveBeenCalledWith(200);
  });

  it("rejects invalid lounge ID", async () => {
    const req = createRequest(HOST, { loungeId: "invalid" });
    req.params.participantId = LISTENER;
    req.body = { role: "Co-DJ" };

    const res = createResponse();

    await updateParticipantRole(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  it("rejects invalid participant ID", async () => {
    const req = createRequest(HOST);
    req.params.participantId = "invalid";
    req.body = { role: "Co-DJ" };

    const res = createResponse();

    await updateParticipantRole(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  it("rejects unsupported roles", async () => {
    const req = createRequest(HOST);
    req.params.participantId = LISTENER;
    req.body = { role: "Admin" };

    const res = createResponse();

    await updateParticipantRole(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  it("returns 404 when lounge does not exist", async () => {
    Lounge.findById.mockResolvedValue(null);

    const req = createRequest(HOST);
    req.params.participantId = LISTENER;
    req.body = { role: "Co-DJ" };

    const res = createResponse();

    await updateParticipantRole(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  it("rejects ended lounge", async () => {
    Lounge.findById.mockResolvedValue(
      createLounge({ status: "ended" })
    );

    const req = createRequest(HOST);
    req.params.participantId = LISTENER;
    req.body = { role: "Co-DJ" };

    const res = createResponse();

    await updateParticipantRole(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  it("rejects non-host users", async () => {
    Lounge.findById.mockResolvedValue(createLounge());

    const req = createRequest(LISTENER);
    req.params.participantId = CODJ;
    req.body = { role: "Co-DJ" };

    const res = createResponse();

    await updateParticipantRole(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
  });

  it("returns 404 when participant is missing", async () => {
    Lounge.findById.mockResolvedValue(createLounge());

    const req = createRequest(HOST);
    req.params.participantId = UNKNOWN;
    req.body = { role: "Co-DJ" };

    const res = createResponse();

    await updateParticipantRole(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  it("prevents changing host role", async () => {
    Lounge.findById.mockResolvedValue(createLounge());

    const req = createRequest(HOST);
    req.params.participantId = HOST;
    req.body = { role: "Listener" };

    const res = createResponse();

    await updateParticipantRole(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  it("handles database errors", async () => {
    Lounge.findById.mockRejectedValue(new Error("Database error"));

    const req = createRequest(HOST);
    req.params.participantId = LISTENER;
    req.body = { role: "Co-DJ" };

    const res = createResponse();

    const spy = vi.spyOn(console, "error").mockImplementation(() => {});

    await updateParticipantRole(req, res);

    expect(res.status).toHaveBeenCalledWith(500);

    spy.mockRestore();
  });
});
