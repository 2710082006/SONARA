
import { describe, it, expect } from "vitest";

import {
  isBpmCompatible,
  isCamelotCompatible,
  isSegueCompatible,
  rankSegueCandidates,
} from "./acousticEngine.js";

describe("SONARA Acoustic Engine", () => {
  it("accepts BPM within 8%", () => {
    expect(isBpmCompatible(120, 128)).toBe(true);
  });

  it("rejects BPM outside 8%", () => {
    expect(isBpmCompatible(120, 140)).toBe(false);
  });

  it("supports half-time and double-time", () => {
    expect(isBpmCompatible(120, 60)).toBe(true);
    expect(isBpmCompatible(120, 240)).toBe(true);
  });

  it("rejects invalid BPM values", () => {
    expect(isBpmCompatible(0, 120)).toBe(false);
    expect(isBpmCompatible(-10, 120)).toBe(false);
    expect(isBpmCompatible(NaN, 120)).toBe(false);
    expect(isBpmCompatible(120, Infinity)).toBe(false);
  });

  it("accepts compatible Camelot keys", () => {
    expect(isCamelotCompatible("8A", "8A")).toBe(true);
    expect(isCamelotCompatible("8A", "9A")).toBe(true);
    expect(isCamelotCompatible("8A", "8B")).toBe(true);
    expect(isCamelotCompatible("12A", "1A")).toBe(true);
  });

  it("rejects incompatible or invalid Camelot keys", () => {
    expect(isCamelotCompatible("8A", "10A")).toBe(false);
    expect(isCamelotCompatible("8A", "9B")).toBe(false);
    expect(isCamelotCompatible("13A", "8A")).toBe(false);
    expect(isCamelotCompatible(null, "8A")).toBe(false);
  });

  it("requires both BPM and Camelot compatibility", () => {
    const current = { bpm: 120, camelotKey: "8A" };

    expect(
      isSegueCompatible(current, {
        bpm: 140,
        camelotKey: "8A",
      })
    ).toBe(false);

    expect(
      isSegueCompatible(current, {
        bpm: 120,
        camelotKey: "10A",
      })
    ).toBe(false);

    expect(
      isSegueCompatible(current, {
        bpm: 120,
        camelotKey: "9A",
      })
    ).toBe(true);
  });

  it("ranks compatible tracks and excludes the current track", () => {
    const current = {
      _id: "current",
      bpm: 120,
      camelotKey: "8A",
      energy: 0.7,
    };

    const candidates = [
      {
        _id: "compatible",
        bpm: 124,
        camelotKey: "9A",
        energy: 0.72,
      },
      {
        _id: "incompatible",
        bpm: 145,
        camelotKey: "2A",
        energy: 0.9,
      },
      {
        _id: "current",
        bpm: 120,
        camelotKey: "8A",
        energy: 0.7,
      },
    ];

    const results = rankSegueCandidates(current, candidates);

    expect(results).toHaveLength(1);
    expect(results[0].track._id).toBe("compatible");
  });

  it("applies the 50/30/20 ranking weights", () => {
    const current = {
      _id: "current",
      bpm: 120,
      camelotKey: "8A",
      energy: 0.7,
    };

    const [result] = rankSegueCandidates(
      current,
      [
        {
          _id: "exact",
          bpm: 120,
          camelotKey: "8A",
          energy: 0.7,
        },
      ]
    );

    // 0.5(1.0) + 0.3(1.0) + 0.2(1.0)
    expect(result.score).toBe(1);
  });

  it("penalizes recently played tracks", () => {
    const current = {
      _id: "current",
      bpm: 120,
      camelotKey: "8A",
      energy: 0.7,
    };

    const candidates = [
      {
        _id: "recent",
        bpm: 120,
        camelotKey: "8A",
        energy: 0.7,
      },
      {
        _id: "fresh",
        bpm: 120,
        camelotKey: "8A",
        energy: 0.7,
      },
    ];

    const results = rankSegueCandidates(
      current,
      candidates,
      ["recent"]
    );

    expect(results[0].track._id).toBe("fresh");
    expect(results[0].score).toBeGreaterThan(results[1].score);
  });

  it("does not produce NaN when energy metadata is missing", () => {
    const current = {
      _id: "current",
      bpm: 120,
      camelotKey: "8A",
    };

    const results = rankSegueCandidates(current, [
      {
        _id: "candidate",
        bpm: 120,
        camelotKey: "8A",
      },
    ]);

    expect(results).toHaveLength(1);
    expect(Number.isFinite(results[0].score)).toBe(true);
  });
});
it("accepts exact 8% BPM boundary", () => {
  expect(isBpmCompatible(100, 108)).toBe(true);
});

it("rejects BPM just beyond 8% boundary", () => {
  expect(isBpmCompatible(100, 108.1)).toBe(false);
});

it("supports recent-track recency ordering", () => {
  const current = {
    _id: "current",
    bpm: 120,
    camelotKey: "8A",
    energy: 0.7,
  };

  const candidates = [
    {
      _id: "recent",
      bpm: 120,
      camelotKey: "8A",
      energy: 0.7,
    },
    {
      _id: "older",
      bpm: 120,
      camelotKey: "8A",
      energy: 0.7,
    },
    {
      _id: "fresh",
      bpm: 120,
      camelotKey: "8A",
      energy: 0.7,
    },
  ];

  const results = rankSegueCandidates(
    current,
    candidates,
    ["recent", "older"]
  );

  expect(results[0].track._id).toBe("fresh");
  expect(results[1].track._id).toBe("older");
  expect(results[2].track._id).toBe("recent");
});

it("passes 20 simulated segue decisions with valid compatibility and ranking", () => {
  const current = {
    _id: "current",
    bpm: 120,
    camelotKey: "8A",
    energy: 0.7,
  };

  const candidates = Array.from({ length: 20 }, (_, i) => ({
    _id: `candidate-${i + 1}`,
    bpm: 120 + (i % 9),
    camelotKey: i % 2 === 0 ? "8A" : "9A",
    energy: 0.5 + (i % 5) * 0.1,
  }));

  const results = rankSegueCandidates(
    current,
    candidates,
    ["candidate-1", "candidate-2", "candidate-3"]
  );

  expect(results.length).toBeGreaterThan(0);
  expect(results.length).toBeLessThanOrEqual(20);

  results.forEach((result) => {
    expect(result.track._id).not.toBe("current");
    expect(isSegueCompatible(current, result.track)).toBe(true);
    expect(Number.isFinite(result.score)).toBe(true);
    expect(result.score).toBeGreaterThanOrEqual(0);
    expect(result.score).toBeLessThanOrEqual(1);
  });

  for (let i = 1; i < results.length; i++) {
    expect(results[i - 1].score).toBeGreaterThanOrEqual(
      results[i].score
    );
  }
});

it("ranks tracks higher when their mood and energy match", () => {
  const current = {
    _id: "current",
    bpm: 120,
    camelotKey: "8A",
    energy: 0.7,
    valence: 0.8,
  };

  const candidates = [
    {
      _id: "low-mood",
      bpm: 120,
      camelotKey: "8A",
      energy: 0.7,
      valence: 0.2,
    },
    {
      _id: "matching-mood",
      bpm: 120,
      camelotKey: "8A",
      energy: 0.7,
      valence: 0.8,
    },
  ];

  const results = rankSegueCandidates(
    current,
    candidates,
    []
  );

  expect(results[0].track._id).toBe("matching-mood");
  expect(results[0].score).toBeGreaterThan(
    results[1].score
  );
});

it("handles missing mood metadata without invalid scores", () => {
  const current = {
    _id: "current",
    bpm: 120,
    camelotKey: "8A",
  };

  const candidates = [
    {
      _id: "candidate",
      bpm: 120,
      camelotKey: "8A",
    },
  ];

  const results = rankSegueCandidates(
    current,
    candidates,
    []
  );

  expect(results).toHaveLength(1);
  expect(Number.isFinite(results[0].score)).toBe(true);
});

