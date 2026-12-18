
import { beforeEach, describe, expect, it, vi } from "vitest";

const { Track, User, rankSegueCandidates } = vi.hoisted(() => ({
  Track: { findById: vi.fn(), find: vi.fn() },
  User: { findById: vi.fn() },
  rankSegueCandidates: vi.fn(),
}));

vi.mock("../models/Track.js", () => ({ default: Track }));
vi.mock("../models/User.js", () => ({ default: User }));
vi.mock("../services/acousticEngine.js", () => ({
  rankSegueCandidates,
}));

import { getSegueRecommendations } from "./segueController.js";

function mockRes() {
  const res = {};
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res;
}

const currentTrack = {
  _id: "track1",
  title: "Current Track",
  bpm: 120,
  camelotKey: "8A",
};

beforeEach(() => vi.clearAllMocks());

describe("getSegueRecommendations", () => {
  it("rejects invalid track IDs", async () => {
    const res = mockRes();

    await getSegueRecommendations(
      { params: { trackId: "invalid" }, user: { id: "user1" } },
      res
    );

    expect(res.status).toHaveBeenCalledWith(400);
    expect(Track.findById).not.toHaveBeenCalled();
  });

  it("returns 404 when current track does not exist", async () => {
    Track.findById.mockReturnValue({
      lean: vi.fn().mockResolvedValue(null),
    });

    const res = mockRes();

    await getSegueRecommendations(
      {
        params: { trackId: "507f1f77bcf86cd799439011" },
        user: { id: "user1" },
      },
      res
    );

    expect(res.status).toHaveBeenCalledWith(404);
  });

  it("returns ranked recommendations", async () => {
    const candidates = [{ _id: "track2" }, { _id: "track3" }];
    const recommendations = [{ id: "track2", score: 0.95 }];

    Track.findById.mockReturnValue({
      lean: vi.fn().mockResolvedValue(currentTrack),
    });

    User.findById.mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue({
          recentlyPlayed: [],
        }),
      }),
    });

    Track.find.mockReturnValue({
      lean: vi.fn().mockResolvedValue(candidates),
    });

    rankSegueCandidates.mockReturnValue(recommendations);

    const res = mockRes();

    await getSegueRecommendations(
      {
        params: { trackId: "507f1f77bcf86cd799439011" },
        user: { id: "user1" },
      },
      res
    );

    expect(rankSegueCandidates).toHaveBeenCalledWith(
      currentTrack,
      candidates,
      []
    );

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      currentTrack: {
        id: currentTrack._id,
        title: currentTrack.title,
        bpm: currentTrack.bpm,
        camelotKey: currentTrack.camelotKey,
      },
      count: 1,
      recommendations,
    });
  });

  it("sorts listening history newest first and excludes missing tracks", async () => {
    const history = [
      { track: "older", playedAt: "2026-01-01" },
      { track: null, playedAt: "2026-01-03" },
      { track: "newest", playedAt: "2026-01-05" },
    ];

    Track.findById.mockReturnValue({
      lean: vi.fn().mockResolvedValue(currentTrack),
    });

    User.findById.mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue({
          recentlyPlayed: history,
        }),
      }),
    });

    Track.find.mockReturnValue({
      lean: vi.fn().mockResolvedValue([]),
    });

    rankSegueCandidates.mockReturnValue([]);

    const res = mockRes();

    await getSegueRecommendations(
      {
        params: { trackId: "507f1f77bcf86cd799439011" },
        user: { id: "user1" },
      },
      res
    );

    expect(rankSegueCandidates).toHaveBeenCalledWith(
      currentTrack,
      [],
      ["newest", "older"]
    );
  });

  it("handles a user without listening history", async () => {
    Track.findById.mockReturnValue({
      lean: vi.fn().mockResolvedValue(currentTrack),
    });

    User.findById.mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue(null),
      }),
    });

    Track.find.mockReturnValue({
      lean: vi.fn().mockResolvedValue([]),
    });

    rankSegueCandidates.mockReturnValue([]);

    const res = mockRes();

    await getSegueRecommendations(
      {
        params: { trackId: "507f1f77bcf86cd799439011" },
        user: { id: "user1" },
      },
      res
    );

    expect(rankSegueCandidates).toHaveBeenCalledWith(
      currentTrack,
      [],
      []
    );
    expect(res.status).toHaveBeenCalledWith(200);
  });

  it("handles database errors", async () => {
    Track.findById.mockReturnValue({
      lean: vi.fn().mockRejectedValue(new Error("DB error")),
    });

    const res = mockRes();

    await getSegueRecommendations(
      {
        params: { trackId: "507f1f77bcf86cd799439011" },
        user: { id: "user1" },
      },
      res
    );

    expect(res.status).toHaveBeenCalledWith(500);
  });

  it("handles recommendation engine errors", async () => {
    Track.findById.mockReturnValue({
      lean: vi.fn().mockResolvedValue(currentTrack),
    });

    User.findById.mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue({ recentlyPlayed: [] }),
      }),
    });

    Track.find.mockReturnValue({
      lean: vi.fn().mockResolvedValue([]),
    });

    rankSegueCandidates.mockImplementation(() => {
      throw new Error("Engine error");
    });

    const res = mockRes();

    await getSegueRecommendations(
      {
        params: { trackId: "507f1f77bcf86cd799439011" },
        user: { id: "user1" },
      },
      res
    );

    expect(res.status).toHaveBeenCalledWith(500);
  });
});
