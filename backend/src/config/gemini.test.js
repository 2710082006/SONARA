
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("dotenv", () => ({
  default: {
    config: vi.fn(),
  },
}));

vi.mock("@google/genai", () => ({
  GoogleGenAI: vi.fn(function (options) {
    this.options = options;
  }),
}));

describe("Gemini configuration", () => {
  let originalApiKey;
  let originalModel;

  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();

    originalApiKey = process.env.GEMINI_API_KEY;
    originalModel = process.env.GEMINI_MODEL;

    delete process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_MODEL;
  });

  afterEach(() => {
    if (originalApiKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = originalApiKey;
    }

    if (originalModel === undefined) {
      delete process.env.GEMINI_MODEL;
    } else {
      process.env.GEMINI_MODEL = originalModel;
    }
  });

  it("throws an error when API key is missing", async () => {
    const { getGeminiClient } = await import("./gemini.js");

    expect(() => getGeminiClient()).toThrow(
      "GEMINI_API_KEY is not loading from backend/.env"
    );
  });

  it("throws an error when API key is empty", async () => {
    process.env.GEMINI_API_KEY = "   ";

    const { getGeminiClient } = await import("./gemini.js");

    expect(() => getGeminiClient()).toThrow(
      "GEMINI_API_KEY is not loading from backend/.env"
    );
  });

  it("initializes Gemini with the trimmed API key", async () => {
    process.env.GEMINI_API_KEY = "  test-gemini-key  ";

    const { getGeminiClient } = await import("./gemini.js");
    const { GoogleGenAI } = await import("@google/genai");

    const client = getGeminiClient();

    expect(GoogleGenAI).toHaveBeenCalledWith({
      apiKey: "test-gemini-key",
    });

    expect(client.options).toEqual({
      apiKey: "test-gemini-key",
    });
  });

  it("returns the cached Gemini client on subsequent calls", async () => {
    process.env.GEMINI_API_KEY = "test-gemini-key";

    const { getGeminiClient } = await import("./gemini.js");
    const { GoogleGenAI } = await import("@google/genai");

    const firstClient = getGeminiClient();
    const secondClient = getGeminiClient();

    expect(firstClient).toBe(secondClient);
    expect(GoogleGenAI).toHaveBeenCalledTimes(1);
  });

  it("exports the default Gemini model", async () => {
    const { GEMINI_MODEL } = await import("./gemini.js");

    expect(GEMINI_MODEL).toBe("gemini-flash-latest");
  });

  it("uses the model specified in environment variables", async () => {
    process.env.GEMINI_MODEL = "gemini-2.5-flash";

    const { GEMINI_MODEL } = await import("./gemini.js");

    expect(GEMINI_MODEL).toBe("gemini-2.5-flash");
  });
});

