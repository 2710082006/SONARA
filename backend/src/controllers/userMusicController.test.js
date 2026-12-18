
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../models/User.js", () => ({
  default: {
    findById: vi.fn(),
    findByIdAndUpdate: vi.fn(),
  },
}));

vi.mock("../models/Track.js", () => ({
  default: {
    exists: vi.fn(),
  },
}));

import User from "../models/User.js";
import Track from "../models/Track.js";
import {
  getRecentlyPlayed,
  recordRecentlyPlayed,
  getTrackFeedback,
  setTrackFeedback,
  deleteTrackFeedback,
} from "./userMusicController.js";

const USER_ID = "507f1f77bcf86cd799439011";
const TRACK_ID = "507f1f77bcf86cd799439012";
const INVALID_ID = "invalid-id";

function createResponse() {
  const res = {};
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res;
}

function createRequest({
  userId = USER_ID,
  trackId = TRACK_ID,
  body = {},
} = {}) {
  return {
    user: { id: userId },
    params: { trackId },
    body,
  };
}

function createPopulateQuery(result) {
  const query = {
    select: vi.fn().mockReturnThis(),
    populate: vi.fn().mockResolvedValue(result),
  };

  return query;
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("getRecentlyPlayed", () => {
  it("returns recently played tracks", async () => {
    const history = [
      { track: { title: "Track 1" }, playedAt: new Date("2026-01-02") },
      { track: { title: "Track 2" }, playedAt: new Date("2026-01-01") },
    ];

    const query = createPopulateQuery({ recentlyPlayed: history });
    User.findById.mockReturnValue(query);

    const req = createRequest();
    const res = createResponse();

    await getRecentlyPlayed(req, res);

    expect(User.findById).toHaveBeenCalledWith(USER_ID);
    expect(query.select).toHaveBeenCalledWith("recentlyPlayed");
    expect(query.populate).toHaveBeenCalledWith("recentlyPlayed.track");
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      recentlyPlayed: history,
    });
  });

  it("filters out history entries without a populated track", async () => {
    const history = [
      { track: { title: "Available Track" }, playedAt: new Date() },
      { track: null, playedAt: new Date() },
    ];

    User.findById.mockReturnValue(
      createPopulateQuery({ recentlyPlayed: history })
    );

    const res = createResponse();

    await getRecentlyPlayed(createRequest(), res);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      recentlyPlayed: [history[0]],
    });
  });

  it("returns empty history when user does not exist", async () => {
    User.findById.mockReturnValue(createPopulateQuery(null));

    const res = createResponse();

    await getRecentlyPlayed(createRequest(), res);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      recentlyPlayed: [],
    });
  });

  it("returns 500 when database query fails", async () => {
    User.findById.mockImplementation(() => {
      throw new Error("Database error");
    });

    const res = createResponse();

    await getRecentlyPlayed(createRequest(), res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: "Could not load listening history.",
    });
  });
});

describe("recordRecentlyPlayed", () => {
  it("rejects an invalid track ID", async () => {
    const res = createResponse();

    await recordRecentlyPlayed(
      createRequest({ trackId: INVALID_ID }),
      res
    );

    expect(res.status).toHaveBeenCalledWith(400);
    expect(Track.exists).not.toHaveBeenCalled();
  });

  it("returns 404 when track does not exist", async () => {
    Track.exists.mockResolvedValue(null);

    const res = createResponse();

    await recordRecentlyPlayed(createRequest(), res);

    expect(Track.exists).toHaveBeenCalledWith({ _id: TRACK_ID });
    expect(res.status).toHaveBeenCalledWith(404);
  });

  it("returns 404 when user does not exist", async () => {
    Track.exists.mockResolvedValue({ _id: TRACK_ID });

    const updateQuery = {
      select: vi.fn().mockResolvedValue(null),
    };

    User.findByIdAndUpdate
      .mockResolvedValueOnce({})
      .mockReturnValueOnce(updateQuery);

    const res = createResponse();

    await recordRecentlyPlayed(createRequest(), res);

    expect(User.findByIdAndUpdate).toHaveBeenCalledTimes(2);
    expect(updateQuery.select).toHaveBeenCalledWith("_id");
    expect(res.status).toHaveBeenCalledWith(404);
  });

  it("records a track successfully", async () => {
    Track.exists.mockResolvedValue({ _id: TRACK_ID });

    const updateQuery = {
      select: vi.fn().mockResolvedValue({ _id: USER_ID }),
    };

    User.findByIdAndUpdate
      .mockResolvedValueOnce({})
      .mockReturnValueOnce(updateQuery);

    const res = createResponse();

    await recordRecentlyPlayed(createRequest(), res);

    expect(User.findByIdAndUpdate).toHaveBeenNthCalledWith(
      1,
      USER_ID,
      { $pull: { recentlyPlayed: { track: TRACK_ID } } }
    );

    const secondCall = User.findByIdAndUpdate.mock.calls[1];

    expect(secondCall[0]).toBe(USER_ID);
    expect(secondCall[1].$push.recentlyPlayed.$each[0].track).toBe(TRACK_ID);
    expect(secondCall[1].$push.recentlyPlayed.$position).toBe(0);
    expect(secondCall[1].$push.recentlyPlayed.$slice).toBe(50);
    expect(secondCall[2]).toEqual({ new: true });

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      message: "Listening history updated.",
    });
  });

  it("returns 500 when database operation fails", async () => {
    Track.exists.mockRejectedValue(new Error("Database error"));

    const res = createResponse();

    await recordRecentlyPlayed(createRequest(), res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: "Could not update listening history.",
    });
  });
});

describe("getTrackFeedback", () => {
  it("returns track feedback", async () => {
    const feedback = [
      { track: { title: "Track 1" }, rating: "like" },
      { track: { title: "Track 2" }, rating: "dislike" },
    ];

    const query = createPopulateQuery({ trackFeedback: feedback });
    User.findById.mockReturnValue(query);

    const res = createResponse();

    await getTrackFeedback(createRequest(), res);

    expect(User.findById).toHaveBeenCalledWith(USER_ID);
    expect(query.select).toHaveBeenCalledWith("trackFeedback");
    expect(query.populate).toHaveBeenCalledWith("trackFeedback.track");
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      feedback,
    });
  });

  it("filters feedback entries without a populated track", async () => {
    const feedback = [
      { track: { title: "Track 1" }, rating: "like" },
      { track: null, rating: "dislike" },
    ];

    User.findById.mockReturnValue(
      createPopulateQuery({ trackFeedback: feedback })
    );

    const res = createResponse();

    await getTrackFeedback(createRequest(), res);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      feedback: [feedback[0]],
    });
  });

  it("returns empty feedback when user does not exist", async () => {
    User.findById.mockReturnValue(createPopulateQuery(null));

    const res = createResponse();

    await getTrackFeedback(createRequest(), res);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      feedback: [],
    });
  });

  it("returns 500 when database query fails", async () => {
    User.findById.mockImplementation(() => {
      throw new Error("Database error");
    });

    const res = createResponse();

    await getTrackFeedback(createRequest(), res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: "Could not load track feedback.",
    });
  });
});

describe("setTrackFeedback", () => {
  it("rejects an invalid track ID", async () => {
    const res = createResponse();

    await setTrackFeedback(
      createRequest({ trackId: INVALID_ID, body: { rating: "like" } }),
      res
    );

    expect(res.status).toHaveBeenCalledWith(400);
    expect(Track.exists).not.toHaveBeenCalled();
  });

  it("rejects an invalid rating", async () => {
    const res = createResponse();

    await setTrackFeedback(
      createRequest({ body: { rating: "neutral" } }),
      res
    );

    expect(res.status).toHaveBeenCalledWith(400);
    expect(Track.exists).not.toHaveBeenCalled();
  });

  it("returns 404 when track does not exist", async () => {
    Track.exists.mockResolvedValue(null);

    const res = createResponse();

    await setTrackFeedback(
      createRequest({ body: { rating: "like" } }),
      res
    );

    expect(res.status).toHaveBeenCalledWith(404);
  });

  it("returns 404 when user does not exist", async () => {
    Track.exists.mockResolvedValue({ _id: TRACK_ID });
    User.findById.mockResolvedValue(null);

    const res = createResponse();

    await setTrackFeedback(
      createRequest({ body: { rating: "like" } }),
      res
    );

    expect(User.findById).toHaveBeenCalledWith(USER_ID);
    expect(res.status).toHaveBeenCalledWith(404);
  });

  it("adds new track feedback", async () => {
    Track.exists.mockResolvedValue({ _id: TRACK_ID });

    const user = {
      trackFeedback: [],
      save: vi.fn().mockResolvedValue(true),
    };

    User.findById.mockResolvedValue(user);

    const res = createResponse();

    await setTrackFeedback(
      createRequest({ body: { rating: "like" } }),
      res
    );

    expect(user.trackFeedback).toHaveLength(1);
    expect(user.trackFeedback[0]).toEqual({
      track: TRACK_ID,
      rating: "like",
    });
    expect(user.save).toHaveBeenCalledOnce();
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      message: "Music preference saved.",
      feedback: user.trackFeedback,
    });
  });

  it("updates existing feedback instead of adding a duplicate", async () => {
    Track.exists.mockResolvedValue({ _id: TRACK_ID });

    const existingFeedback = {
      track: { toString: () => TRACK_ID },
      rating: "like",
    };

    const user = {
      trackFeedback: [existingFeedback],
      save: vi.fn().mockResolvedValue(true),
    };

    User.findById.mockResolvedValue(user);

    const res = createResponse();

    await setTrackFeedback(
      createRequest({ body: { rating: "dislike" } }),
      res
    );

    expect(user.trackFeedback).toHaveLength(1);
    expect(existingFeedback.rating).toBe("dislike");
    expect(user.save).toHaveBeenCalledOnce();
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      message: "Music preference saved.",
      feedback: user.trackFeedback,
    });
  });

  it("returns 500 when saving feedback fails", async () => {
    Track.exists.mockResolvedValue({ _id: TRACK_ID });

    const user = {
      trackFeedback: [],
      save: vi.fn().mockRejectedValue(new Error("Save failed")),
    };

    User.findById.mockResolvedValue(user);

    const res = createResponse();

    await setTrackFeedback(
      createRequest({ body: { rating: "like" } }),
      res
    );

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: "Could not save music preference.",
    });
  });
});

describe("deleteTrackFeedback", () => {
  it("rejects an invalid track ID", async () => {
    const res = createResponse();

    await deleteTrackFeedback(
      createRequest({ trackId: INVALID_ID }),
      res
    );

    expect(res.status).toHaveBeenCalledWith(400);
    expect(User.findByIdAndUpdate).not.toHaveBeenCalled();
  });

  it("returns 404 when user does not exist", async () => {
    User.findByIdAndUpdate.mockResolvedValue(null);

    const res = createResponse();

    await deleteTrackFeedback(createRequest(), res);

    expect(User.findByIdAndUpdate).toHaveBeenCalledWith(
      USER_ID,
      { $pull: { trackFeedback: { track: TRACK_ID } } },
      { new: true }
    );

    expect(res.status).toHaveBeenCalledWith(404);
  });

  it("deletes feedback successfully", async () => {
    User.findByIdAndUpdate.mockResolvedValue({ _id: USER_ID });

    const res = createResponse();

    await deleteTrackFeedback(createRequest(), res);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      message: "Music preference removed.",
    });
  });

  it("returns 500 when database operation fails", async () => {
    User.findByIdAndUpdate.mockRejectedValue(
      new Error("Database error")
    );

    const res = createResponse();

    await deleteTrackFeedback(createRequest(), res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: "Could not remove music preference.",
    });
  });
});
