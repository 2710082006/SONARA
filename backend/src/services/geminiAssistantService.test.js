
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../config/gemini.js", () => ({
  getGeminiClient: vi.fn(),
  GEMINI_MODEL: "test-gemini-model",
}));

import {
  getGeminiClient,
} from "../config/gemini.js";
import {
  generateDJAssistantResponse,
} from "./geminiAssistantService.js";

function createClient(createMock) {
  return {
    interactions: {
      create: createMock,
    },
  };
}

function createInput(overrides = {}) {
  return {
    question: "Suggest energetic tracks",
    context: [
      {
        title: "Electric Energy",
        artist: "DJ Alpha",
        bpm: 128,
      },
    ],
    conversationHistory: [],
    ...overrides,
  };
}

describe("geminiAssistantService", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    // Make retry delays immediate so tests do not wait seconds.
    vi.spyOn(globalThis, "setTimeout").mockImplementation((callback) => {
      callback();
      return 0;
    });

    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("generates and returns a trimmed assistant response", async () => {
    const createMock = vi.fn().mockResolvedValue({
      output_text: "  Try some energetic dance tracks.  ",
    });

    getGeminiClient.mockReturnValue(createClient(createMock));

    const result = await generateDJAssistantResponse(createInput());

    expect(result).toBe("Try some energetic dance tracks.");
    expect(createMock).toHaveBeenCalledOnce();
  });

  it("uses the configured Gemini model and disables response storage", async () => {
    const createMock = vi.fn().mockResolvedValue({
      output_text: "Hello!",
    });

    getGeminiClient.mockReturnValue(createClient(createMock));

    await generateDJAssistantResponse(createInput());

    expect(createMock).toHaveBeenCalledWith(
      expect.objectContaining({
        model: "test-gemini-model",
        store: false,
      })
    );
  });

  it("includes the user question in the prompt", async () => {
    const createMock = vi.fn().mockResolvedValue({
      output_text: "Here are some suggestions.",
    });

    getGeminiClient.mockReturnValue(createClient(createMock));

    await generateDJAssistantResponse(
      createInput({ question: "Find relaxing music" })
    );

    const prompt = createMock.mock.calls[0][0].input;

    expect(prompt).toContain("Find relaxing music");
    expect(prompt).toContain("SONARA AI DJ");
  });

  it("includes retrieved database context in the prompt", async () => {
    const createMock = vi.fn().mockResolvedValue({
      output_text: "Electric Energy is a suitable track.",
    });

    getGeminiClient.mockReturnValue(createClient(createMock));

    await generateDJAssistantResponse(createInput());

    const prompt = createMock.mock.calls[0][0].input;

    expect(prompt).toContain("Electric Energy");
    expect(prompt).toContain("DJ Alpha");
    expect(prompt).toContain("128");
  });

  it("includes conversation history in the prompt", async () => {
    const createMock = vi.fn().mockResolvedValue({
      output_text: "That track has a high energy level.",
    });

    getGeminiClient.mockReturnValue(createClient(createMock));

    await generateDJAssistantResponse(
      createInput({
        conversationHistory: [
          { role: "user", text: "Suggest a dance track." },
          { role: "assistant", text: "Try Electric Energy." },
        ],
      })
    );

    const prompt = createMock.mock.calls[0][0].input;

    expect(prompt).toContain("USER: Suggest a dance track.");
    expect(prompt).toContain("SONARA: Try Electric Energy.");
  });

  it("uses the no previous conversation fallback for empty history", async () => {
    const createMock = vi.fn().mockResolvedValue({
      output_text: "Hello!",
    });

    getGeminiClient.mockReturnValue(createClient(createMock));

    await generateDJAssistantResponse(
      createInput({ conversationHistory: [] })
    );

    expect(createMock.mock.calls[0][0].input).toContain(
      "No previous conversation."
    );
  });

  it("throws when Gemini returns an empty response", async () => {
    const createMock = vi.fn().mockResolvedValue({
      output_text: "",
    });

    getGeminiClient.mockReturnValue(createClient(createMock));

    await expect(
      generateDJAssistantResponse(createInput())
    ).rejects.toThrow("Gemini returned an empty response.");
  });

  it("throws when Gemini returns no output_text", async () => {
    const createMock = vi.fn().mockResolvedValue({});

    getGeminiClient.mockReturnValue(createClient(createMock));

    await expect(
      generateDJAssistantResponse(createInput())
    ).rejects.toThrow("Gemini returned an empty response.");
  });

  it("does not retry a non-retryable error", async () => {
    const error = new Error("Invalid API key");
    error.status = 401;

    const createMock = vi.fn().mockRejectedValue(error);

    getGeminiClient.mockReturnValue(createClient(createMock));

    await expect(
      generateDJAssistantResponse(createInput())
    ).rejects.toThrow("Invalid API key");

    expect(createMock).toHaveBeenCalledOnce();
  });

  it("retries a rate-limit error and succeeds", async () => {
    const createMock = vi
      .fn()
      .mockRejectedValueOnce(Object.assign(new Error("Rate limited"), {
        status: 429,
      }))
      .mockResolvedValueOnce({
        output_text: "Try these tracks.",
      });

    getGeminiClient.mockReturnValue(createClient(createMock));

    const result = await generateDJAssistantResponse(createInput());

    expect(result).toBe("Try these tracks.");
    expect(createMock).toHaveBeenCalledTimes(2);
    expect(console.warn).toHaveBeenCalledOnce();
  });

  it.each([500, 502, 503, 504])(
    "retries a temporary server error with status %s",
    async (status) => {
      const createMock = vi
        .fn()
        .mockRejectedValueOnce(
          Object.assign(new Error("Temporary server error"), { status })
        )
        .mockResolvedValueOnce({
          output_text: "Recovered response.",
        });

      getGeminiClient.mockReturnValue(createClient(createMock));

      const result = await generateDJAssistantResponse(createInput());

      expect(result).toBe("Recovered response.");
      expect(createMock).toHaveBeenCalledTimes(2);
    }
  );

  it("supports retry-after headers expressed in seconds", async () => {
    const error = new Error("Rate limited");
    error.status = 429;
    error.headers = {
      get: vi.fn().mockReturnValue("2"),
    };

    const createMock = vi
      .fn()
      .mockRejectedValueOnce(error)
      .mockResolvedValueOnce({
        output_text: "Success after retry.",
      });

    getGeminiClient.mockReturnValue(createClient(createMock));

    const result = await generateDJAssistantResponse(createInput());

    expect(result).toBe("Success after retry.");
    expect(globalThis.setTimeout).toHaveBeenCalledWith(
      expect.any(Function),
      2000
    );
  });

  it("supports retry-after headers as plain objects", async () => {
    const error = new Error("Rate limited");
    error.status = 429;
    error.headers = {
      "retry-after": "3",
    };

    const createMock = vi
      .fn()
      .mockRejectedValueOnce(error)
      .mockResolvedValueOnce({
        output_text: "Success.",
      });

    getGeminiClient.mockReturnValue(createClient(createMock));

    await generateDJAssistantResponse(createInput());

    expect(globalThis.setTimeout).toHaveBeenCalledWith(
      expect.any(Function),
      3000
    );
  });

  it("caps retry-after delays at 60 seconds", async () => {
    const error = new Error("Rate limited");
    error.status = 429;
    error.headers = {
      get: vi.fn().mockReturnValue("120"),
    };

    const createMock = vi
      .fn()
      .mockRejectedValueOnce(error)
      .mockResolvedValueOnce({
        output_text: "Success.",
      });

    getGeminiClient.mockReturnValue(createClient(createMock));

    await generateDJAssistantResponse(createInput());

    expect(globalThis.setTimeout).toHaveBeenCalledWith(
      expect.any(Function),
      60000
    );
  });

  it("uses exponential backoff when retry-after is unavailable", async () => {
    const createMock = vi
      .fn()
      .mockRejectedValueOnce(
        Object.assign(new Error("Server error"), { status: 500 })
      )
      .mockResolvedValueOnce({
        output_text: "Success.",
      });

    getGeminiClient.mockReturnValue(createClient(createMock));

    await generateDJAssistantResponse(createInput());

    expect(globalThis.setTimeout).toHaveBeenCalledWith(
      expect.any(Function),
      2000
    );
  });

  it("stops after three failed retryable attempts", async () => {
    const error = Object.assign(new Error("Server unavailable"), {
      status: 503,
    });

    const createMock = vi.fn().mockRejectedValue(error);

    getGeminiClient.mockReturnValue(createClient(createMock));

    await expect(
      generateDJAssistantResponse(createInput())
    ).rejects.toThrow("Server unavailable");

    expect(createMock).toHaveBeenCalledTimes(3);
    expect(console.warn).toHaveBeenCalledTimes(2);
  });

  it("supports statusCode when identifying retryable errors", async () => {
    const createMock = vi
      .fn()
      .mockRejectedValueOnce(
        Object.assign(new Error("Temporary error"), {
          statusCode: 503,
        })
      )
      .mockResolvedValueOnce({
        output_text: "Success.",
      });

    getGeminiClient.mockReturnValue(createClient(createMock));

    await expect(
      generateDJAssistantResponse(createInput())
    ).resolves.toBe("Success.");

    expect(createMock).toHaveBeenCalledTimes(2);
  });

  it("supports response.status when identifying retryable errors", async () => {
    const createMock = vi
      .fn()
      .mockRejectedValueOnce(
        Object.assign(new Error("Temporary error"), {
          response: { status: 502 },
        })
      )
      .mockResolvedValueOnce({
        output_text: "Success.",
      });

    getGeminiClient.mockReturnValue(createClient(createMock));

    await expect(
      generateDJAssistantResponse(createInput())
    ).resolves.toBe("Success.");

    expect(createMock).toHaveBeenCalledTimes(2);
  });
});
