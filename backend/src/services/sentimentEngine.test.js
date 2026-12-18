
import { describe, it, expect } from "vitest";
import { classifyTrackSentiment } from "./sentimentEngine.js";

describe("Sentiment Engine", () => {
  it("classifies a happy track", () => {
    const result = classifyTrackSentiment({
      energy: 0.8,
      valence: 0.9,
    });

    expect(result.mood).toBe("Happy");
  });

  it("classifies a chill track", () => {
    const result = classifyTrackSentiment({
      energy: 0.3,
      valence: 0.6,
    });

    expect(result.mood).toBe("Chill");
  });

  it("classifies a focused track", () => {
    const result = classifyTrackSentiment({
      energy: 0.35,
      valence: 0.5,
    });

    expect(result.mood).toBe("Focus");
  });

  it("classifies an energetic track", () => {
    const result = classifyTrackSentiment({
      energy: 0.95,
      valence: 0.75,
    });

    expect(result.mood).toBe("Energetic");
  });

  it("classifies a sad track", () => {
    const result = classifyTrackSentiment({
      energy: 0.25,
      valence: 0.2,
    });

    expect(result.mood).toBe("Sad");
  });

  it("handles missing metadata", () => {
    const result = classifyTrackSentiment({
      energy: null,
      valence: 0.5,
    });

    expect(result.mood).toBe("Unknown");
    expect(result.confidence).toBe(0);
  });

  it("keeps confidence between 0 and 100", () => {
    const result = classifyTrackSentiment({
      energy: 0.65,
      valence: 0.72,
    });

    expect(result.confidence).toBeGreaterThanOrEqual(0);
    expect(result.confidence).toBeLessThanOrEqual(100);
  });
});
