
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../models/Track.js", () => ({
  default: {
    find: vi.fn(),
  },
}));

import Track from "../models/Track.js";
import { retrieveRelevantTracks } from "./ragRetrievalService.js";

const sampleTracks = [
  {
    title: "Electric Energy",
    artist: "DJ Alpha",
    genre: "Dance",
    bpm: 128,
    camelotKey: "8A",
    energy: 0.9,
    valence: 0.8,
  },
  {
    title: "Calm Ocean",
    artist: "Blue Waves",
    genre: "Ambient",
    bpm: 80,
    camelotKey: "4A",
    energy: 0.2,
    valence: 0.5,
  },
  {
    title: "Focus Flow",
    artist: "Study Beats",
    genre: "Lo-fi",
    bpm: 90,
    camelotKey: "5A",
    energy: 0.45,
    valence: 0.5,
  },
  {
    title: "Happy Days",
    artist: "Sunshine",
    genre: "Pop",
    bpm: 110,
    camelotKey: "6B",
    energy: 0.6,
    valence: 0.9,
  },
  {
    title: "Melancholy Rain",
    artist: "Night Sky",
    genre: "Acoustic",
    bpm: 70,
    camelotKey: "2A",
    energy: 0.3,
    valence: 0.1,
  },
];

function mockTrackQuery(tracks = sampleTracks) {
  const query = {
    select: vi.fn().mockReturnThis(),
    sort: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    lean: vi.fn().mockResolvedValue(tracks),
  };

  Track.find.mockReturnValue(query);

  return query;
}

describe("ragRetrievalService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "log").mockImplementation(() => {});
  });
afterEach(() => {
  vi.restoreAllMocks();
});
  it("fetches tracks using the expected query chain", async () => {
    const query = mockTrackQuery();

    await retrieveRelevantTracks("energetic dance");

    expect(Track.find).toHaveBeenCalledOnce();
    expect(query.select).toHaveBeenCalledWith(
      "title artist genre bpm camelotKey energy valence"
    );
    expect(query.sort).toHaveBeenCalledWith({ createdAt: -1 });
    expect(query.limit).toHaveBeenCalledWith(300);
    expect(query.lean).toHaveBeenCalledOnce();
  });

  it("returns tracks matching keywords in their metadata", async () => {
    mockTrackQuery();

    const result = await retrieveRelevantTracks("electric energy");

    expect(result.length).toBeGreaterThan(0);
    expect(result[0].title).toBe("Electric Energy");
    expect(result[0].retrievalScore).toBeGreaterThan(0);
    expect(result[0].retrievalReason).toContain("Keyword match");
  });

  it("matches energetic mood tracks", async () => {
    mockTrackQuery();

    const result = await retrieveRelevantTracks("energetic music");

    expect(result.map((track) => track.title)).toContain(
      "Electric Energy"
    );
    expect(result[0].retrievalReason).toContain("Mood match");
  });

  it("matches chill mood tracks", async () => {
    mockTrackQuery();

    const result = await retrieveRelevantTracks("chill music");

    expect(result.map((track) => track.title)).toContain("Calm Ocean");
  });

  it("matches focus mood tracks", async () => {
    mockTrackQuery();

    const result = await retrieveRelevantTracks("focus study");

    expect(result.map((track) => track.title)).toContain("Focus Flow");
  });

  it("matches happy mood tracks", async () => {
    mockTrackQuery();

    const result = await retrieveRelevantTracks("happy uplifting songs");

    expect(result.map((track) => track.title)).toContain("Happy Days");
  });

  it("matches sad mood tracks", async () => {
    mockTrackQuery();

    const result = await retrieveRelevantTracks("sad emotional music");

    expect(result.map((track) => track.title)).toContain(
      "Melancholy Rain"
    );
  });

  it("assigns both keyword and mood match reasons when applicable", async () => {
    mockTrackQuery();

    const result = await retrieveRelevantTracks(
      "energetic electric dance"
    );

    const track = result.find(
      (item) => item.title === "Electric Energy"
    );

    expect(track.retrievalReason).toEqual([
      "Keyword match",
      "Mood match",
    ]);
  });

  it("sorts results by retrieval score in descending order", async () => {
    mockTrackQuery();

    const result = await retrieveRelevantTracks(
      "energetic electric energy dance"
    );

    for (let index = 1; index < result.length; index++) {
      expect(result[index - 1].retrievalScore).toBeGreaterThanOrEqual(
        result[index].retrievalScore
      );
    }
  });

  it("respects the requested result limit", async () => {
    mockTrackQuery();

    const result = await retrieveRelevantTracks("energetic", 1);

    expect(result).toHaveLength(1);
  });

  it("uses a default limit of six", async () => {
    mockTrackQuery(
      Array.from({ length: 10 }, (_, index) => ({
        title: `Energetic Track ${index}`,
        artist: "DJ",
        genre: "Dance",
        energy: 0.9,
        valence: 0.8,
      }))
    );

    const result = await retrieveRelevantTracks("energetic");

    expect(result).toHaveLength(6);
  });

  it("returns up to three tracks for a general question with no matches", async () => {
    mockTrackQuery();

    const result = await retrieveRelevantTracks("tell me something", 6);

    expect(result).toHaveLength(3);
    expect(result.every((track) => track.retrievalScore === 0)).toBe(true);
    expect(result.every((track) => track.retrievalReason.length === 0)).toBe(
      true
    );
  });

  it("returns an empty list when no tracks are available", async () => {
    mockTrackQuery([]);

    const result = await retrieveRelevantTracks("general music question");

    expect(result).toEqual([]);
  });

  it("returns an empty list for unmatched keywords when a mood rule matched", async () => {
    mockTrackQuery([]);

    const result = await retrieveRelevantTracks("energetic");

    expect(result).toEqual([]);
  });

  it("ignores common stop words while matching keywords", async () => {
    mockTrackQuery();

    const result = await retrieveRelevantTracks(
      "can you please suggest me the electric track"
    );

    expect(result[0].title).toBe("Electric Energy");
  });

  it("handles punctuation and uppercase text in the question", async () => {
    mockTrackQuery();

    const result = await retrieveRelevantTracks("ELECTRIC!!! ENERGY??");

    expect(result[0].title).toBe("Electric Energy");
  });

  it("returns the requested number of general fallback tracks", async () => {
    mockTrackQuery();

    const result = await retrieveRelevantTracks("hello there", 2);

    expect(result).toHaveLength(2);
  });
});
