
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  Soundclash,
  SoundclashVote,
  Lounge,
  Track,
  finishSoundclash,
} = vi.hoisted(() => ({
  Soundclash: {
    findOne: vi.fn(),
    findById: vi.fn(),
    create: vi.fn(),
  },
  SoundclashVote: {
    aggregate: vi.fn(),
    findOne: vi.fn(),
    create: vi.fn(),
  },
  Lounge: { findById: vi.fn() },
  Track: { find: vi.fn() },
  finishSoundclash: vi.fn(),
}));

vi.mock("../models/Soundclash.js", () => ({ default: Soundclash }));
vi.mock("../models/SoundclashVote.js", () => ({
  default: SoundclashVote,
}));
vi.mock("../models/Lounge.js", () => ({ default: Lounge }));
vi.mock("../models/Track.js", () => ({ default: Track }));
vi.mock("../services/soundclashService.js", () => ({
  finishSoundclash,
}));

import {
  createSoundclash,
  getSoundclash,
  voteSoundclash,
} from "./soundclashController.js";

const validId = "507f1f77bcf86cd799439011";
const secondId = "507f1f77bcf86cd799439012";
const thirdId = "507f1f77bcf86cd799439013";

function mockRes() {
  const res = {};
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res;
}

function mockApp(io = null) {
  return {
    get: vi.fn().mockReturnValue(io),
  };
}

function mockIO() {
  return {
    to: vi.fn().mockReturnThis(),
    emit: vi.fn(),
  };
}

function makeLounge(overrides = {}) {
  return {
    status: "active",
    participants: [
      { userId: "user1", role: "Host" },
      { userId: "user2", role: "Member" },
    ],
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("createSoundclash", () => {
  it("rejects invalid lounge IDs", async () => {
    const res = mockRes();

    await createSoundclash(
      {
        params: { loungeId: "bad" },
        body: { trackIds: [validId, secondId] },
        user: { id: "user1" },
      },
      res
    );

    expect(res.status).toHaveBeenCalledWith(400);
  });

  it.each([
    [],
    [validId],
    [validId, secondId, thirdId, "507f1f77bcf86cd799439014", "507f1f77bcf86cd799439015"],
    [validId, "bad"],
    [validId, validId],
  ])("rejects invalid track selection %j", async (trackIds) => {
    const res = mockRes();

    await createSoundclash(
      {
        params: { loungeId: validId },
        body: { trackIds },
        user: { id: "user1" },
      },
      res
    );

    expect(res.status).toHaveBeenCalledWith(400);
  });

  it.each([9, 301, 10.5, "60"])(
    "rejects invalid duration %s",
    async (durationSeconds) => {
      const res = mockRes();

      await createSoundclash(
        {
          params: { loungeId: validId },
          body: { trackIds: [validId, secondId], durationSeconds },
          user: { id: "user1" },
        },
        res
      );

      expect(res.status).toHaveBeenCalledWith(400);
    }
  );

  it("returns 404 when active lounge does not exist", async () => {
    Lounge.findById.mockResolvedValue(null);

    const res = mockRes();

    await createSoundclash(
      {
        params: { loungeId: validId },
        body: { trackIds: [validId, secondId] },
        user: { id: "user1" },
      },
      res
    );

    expect(res.status).toHaveBeenCalledWith(404);
  });

  it("rejects users who are not Host or Co-DJ", async () => {
    Lounge.findById.mockResolvedValue(
      makeLounge({
        participants: [{ userId: "user1", role: "Member" }],
      })
    );

    const res = mockRes();

    await createSoundclash(
      {
        params: { loungeId: validId },
        body: { trackIds: [validId, secondId] },
        user: { id: "user1" },
      },
      res
    );

    expect(res.status).toHaveBeenCalledWith(403);
  });

  it("rejects when another Soundclash is active", async () => {
    Lounge.findById.mockResolvedValue(makeLounge());
    Soundclash.findOne.mockResolvedValue({ _id: "existing" });

    const res = mockRes();

    await createSoundclash(
      {
        params: { loungeId: validId },
        body: { trackIds: [validId, secondId] },
        user: { id: "user1" },
      },
      res
    );

    expect(res.status).toHaveBeenCalledWith(409);
  });

  it("returns 404 when selected tracks are missing", async () => {
    Lounge.findById.mockResolvedValue(makeLounge());
    Soundclash.findOne.mockResolvedValue(null);

    Track.find.mockReturnValue({
      select: vi.fn().mockResolvedValue([{ _id: validId }]),
    });

    const res = mockRes();

    await createSoundclash(
      {
        params: { loungeId: validId },
        body: { trackIds: [validId, secondId] },
        user: { id: "user1" },
      },
      res
    );

    expect(res.status).toHaveBeenCalledWith(404);
  });

  it("creates a Soundclash and emits its socket event", async () => {
    Lounge.findById.mockResolvedValue(makeLounge());
    Soundclash.findOne.mockResolvedValue(null);

    Track.find.mockReturnValue({
      select: vi.fn().mockResolvedValue([
        { _id: validId },
        { _id: secondId },
      ]),
    });

    const created = { _id: "clash1" };
    const populated = { _id: "clash1", candidateTracks: [] };

    Soundclash.create.mockResolvedValue(created);

    Soundclash.findById.mockReturnValue({
      populate: vi.fn().mockResolvedValue(populated),
    });

    const io = mockIO();
    const res = mockRes();

    await createSoundclash(
      {
        params: { loungeId: validId },
        body: { trackIds: [validId, secondId], durationSeconds: 60 },
        user: { id: "user1" },
        app: mockApp(io),
      },
      res
    );

    expect(Soundclash.create).toHaveBeenCalledWith(
      expect.objectContaining({
        loungeId: validId,
        createdBy: "user1",
        candidateTracks: [validId, secondId],
        durationSeconds: 60,
        startsAt: expect.any(Date),
        endsAt: expect.any(Date),
      })
    );

    expect(io.to).toHaveBeenCalledWith(`lounge:${validId}`);
    expect(io.emit).toHaveBeenCalledWith(
      "soundclash.started",
      { soundclash: populated }
    );
    expect(res.status).toHaveBeenCalledWith(201);
  });

  it("handles creation errors", async () => {
    Lounge.findById.mockRejectedValue(new Error("DB error"));

    const res = mockRes();

    await createSoundclash(
      {
        params: { loungeId: validId },
        body: { trackIds: [validId, secondId] },
        user: { id: "user1" },
      },
      res
    );

    expect(res.status).toHaveBeenCalledWith(500);
  });
});

describe("getSoundclash", () => {
  it("rejects invalid lounge IDs", async () => {
    const res = mockRes();

    await getSoundclash(
      {
        params: { loungeId: "bad" },
        user: { id: "user1" },
      },
      res
    );

    expect(res.status).toHaveBeenCalledWith(400);
  });

  it("rejects non-participants", async () => {
    Lounge.findById.mockResolvedValue(
      makeLounge({ participants: [] })
    );

    const res = mockRes();

    await getSoundclash(
      {
        params: { loungeId: validId },
        user: { id: "user1" },
      },
      res
    );

    expect(res.status).toHaveBeenCalledWith(403);
  });


it("returns an empty result when no Soundclash exists", async () => {
  Lounge.findById.mockResolvedValue(makeLounge());

  const query = {
    sort: vi.fn().mockReturnThis(),
    populate: vi.fn().mockReturnThis(),
  };

  // Both populate calls return the same chain.
  query.populate.mockReturnValue(query);

  // Final query result.
  query.then = (resolve) => resolve(null);

  Soundclash.findOne.mockReturnValue(query);

  const res = mockRes();

  await getSoundclash(
    {
      params: { loungeId: validId },
      user: { id: "user1" },
    },
    res
  );

  expect(query.sort).toHaveBeenCalledWith({
    createdAt: -1,
  });

  expect(query.populate).toHaveBeenCalledWith("candidateTracks");
  expect(query.populate).toHaveBeenCalledWith("winnerTrack");

  expect(res.status).toHaveBeenCalledWith(200);
  expect(res.json).toHaveBeenCalledWith({
    success: true,
    soundclash: null,
    voteCounts: {},
    myVote: null,
  });
});



it("returns Soundclash vote counts and current user's vote", async () => {
  const clash = {
    _id: "clash1",
    status: "active",
    endsAt: new Date(Date.now() + 60000),
  };

  Lounge.findById.mockResolvedValue(makeLounge());

  const query = {
    sort: vi.fn().mockReturnThis(),
    populate: vi.fn().mockReturnThis(),
  };

  query.populate.mockReturnValue(query);
  query.then = (resolve) => resolve(clash);

  Soundclash.findOne.mockReturnValue(query);

  SoundclashVote.aggregate.mockResolvedValue([
    { _id: validId, count: 3 },
    { _id: secondId, count: 2 },
  ]);

  SoundclashVote.findOne.mockReturnValue({
    select: vi.fn().mockResolvedValue({
      trackId: validId,
    }),
  });

  const res = mockRes();

  await getSoundclash(
    {
      params: { loungeId: validId },
      user: { id: "user1" },
    },
    res
  );

  expect(res.status).toHaveBeenCalledWith(200);

  expect(res.json).toHaveBeenCalledWith({
    success: true,
    soundclash: clash,
    voteCounts: {
      [validId]: 3,
      [secondId]: 2,
    },
    myVote: validId,
  });
});



it("finishes an expired active Soundclash", async () => {
  const expiredClash = {
    _id: "clash1",
    status: "active",
    endsAt: new Date(Date.now() - 1000),
  };

  const finishedClash = {
    _id: "clash1",
    status: "completed",
  };

  Lounge.findById.mockResolvedValue(makeLounge());

  const query = {
    sort: vi.fn().mockReturnThis(),
    populate: vi.fn().mockReturnThis(),
  };

  query.then = (resolve) => resolve(expiredClash);

  Soundclash.findOne.mockReturnValue(query);

  finishSoundclash.mockResolvedValue(finishedClash);

  SoundclashVote.aggregate.mockResolvedValue([]);

  SoundclashVote.findOne.mockReturnValue({
    select: vi.fn().mockResolvedValue(null),
  });

  const io = mockIO();
  const res = mockRes();

  await getSoundclash(
    {
      params: { loungeId: validId },
      user: { id: "user1" },
      app: mockApp(io),
    },
    res
  );

  expect(finishSoundclash).toHaveBeenCalledWith(
    "clash1",
    io
  );

  expect(res.status).toHaveBeenCalledWith(200);

  expect(res.json).toHaveBeenCalledWith({
    success: true,
    soundclash: finishedClash,
    voteCounts: {},
    myVote: null,
  });
});




  it("handles retrieval errors", async () => {
    Lounge.findById.mockRejectedValue(new Error("DB error"));

    const res = mockRes();

    await getSoundclash(
      {
        params: { loungeId: validId },
        user: { id: "user1" },
      },
      res
    );

    expect(res.status).toHaveBeenCalledWith(500);
  });
});

describe("voteSoundclash", () => {
  it("rejects invalid IDs", async () => {
    const res = mockRes();

    await voteSoundclash(
      {
        params: {
          loungeId: "bad",
          soundclashId: validId,
        },
        body: { trackId: validId },
        user: { id: "user1" },
      },
      res
    );

    expect(res.status).toHaveBeenCalledWith(400);
  });

  it("returns 404 when lounge is not active", async () => {
    Lounge.findById.mockResolvedValue(
      makeLounge({ status: "ended" })
    );

    const res = mockRes();

    await voteSoundclash(
      {
        params: {
          loungeId: validId,
          soundclashId: secondId,
        },
        body: { trackId: thirdId },
        user: { id: "user1" },
      },
      res
    );

    expect(res.status).toHaveBeenCalledWith(404);
  });

  it("rejects users who are not lounge participants", async () => {
    Lounge.findById.mockResolvedValue(
      makeLounge({ participants: [] })
    );

    const res = mockRes();

    await voteSoundclash(
      {
        params: {
          loungeId: validId,
          soundclashId: secondId,
        },
        body: { trackId: thirdId },
        user: { id: "user1" },
      },
      res
    );

    expect(res.status).toHaveBeenCalledWith(403);
  });

  it("rejects closed voting or non-candidate tracks", async () => {
    Lounge.findById.mockResolvedValue(makeLounge());
    Soundclash.findOne.mockResolvedValue(null);

    const res = mockRes();

    await voteSoundclash(
      {
        params: {
          loungeId: validId,
          soundclashId: secondId,
        },
        body: { trackId: thirdId },
        user: { id: "user1" },
      },
      res
    );

    expect(res.status).toHaveBeenCalledWith(400);
  });

  it("prevents duplicate votes", async () => {
    Lounge.findById.mockResolvedValue(makeLounge());

    Soundclash.findOne.mockResolvedValue({
      _id: secondId,
    });

    SoundclashVote.create.mockRejectedValue(
      Object.assign(new Error("Duplicate"), { code: 11000 })
    );

    const res = mockRes();

    await voteSoundclash(
      {
        params: {
          loungeId: validId,
          soundclashId: secondId,
        },
        body: { trackId: thirdId },
        user: { id: "user1" },
      },
      res
    );

    expect(res.status).toHaveBeenCalledWith(409);
  });

  it("records a vote and emits updated vote counts", async () => {
    Lounge.findById.mockResolvedValue(makeLounge());

    Soundclash.findOne.mockResolvedValue({
      _id: secondId,
    });

    SoundclashVote.create.mockResolvedValue({});

    SoundclashVote.aggregate.mockResolvedValue([
      { _id: thirdId, count: 4 },
    ]);

    const io = mockIO();
    const res = mockRes();

    await voteSoundclash(
      {
        params: {
          loungeId: validId,
          soundclashId: secondId,
        },
        body: { trackId: thirdId },
        user: { id: "user1" },
        app: mockApp(io),
      },
      res
    );

    expect(SoundclashVote.create).toHaveBeenCalledWith({
      soundclashId: secondId,
      loungeId: validId,
      userId: "user1",
      trackId: thirdId,
    });

    expect(io.to).toHaveBeenCalledWith(`lounge:${validId}`);
    expect(io.emit).toHaveBeenCalledWith(
      "soundclash.votes.update",
      {
        loungeId: validId,
        soundclashId: secondId,
        voteCounts: { [thirdId]: 4 },
      }
    );

    expect(res.status).toHaveBeenCalledWith(201);
  });

  it("handles unexpected vote errors", async () => {
    Lounge.findById.mockRejectedValue(new Error("DB error"));

    const res = mockRes();

    await voteSoundclash(
      {
        params: {
          loungeId: validId,
          soundclashId: secondId,
        },
        body: { trackId: thirdId },
        user: { id: "user1" },
      },
      res
    );

    expect(res.status).toHaveBeenCalledWith(500);
  });
});
