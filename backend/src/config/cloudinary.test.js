
import { describe, it, expect, vi, beforeEach } from "vitest";

const configMock = vi.fn();

vi.mock("cloudinary", () => ({
  v2: {
    config: configMock,
  },
}));

describe("Cloudinary configuration", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();

    process.env.CLOUDINARY_CLOUD_NAME = "test-cloud";
    process.env.CLOUDINARY_API_KEY = "test-api-key";
    process.env.CLOUDINARY_API_SECRET = "test-secret";
  });

  it("configures Cloudinary with environment variables", async () => {
    await import("./cloudinary.js");

    expect(configMock).toHaveBeenCalledWith({
      cloud_name: "test-cloud",
      api_key: "test-api-key",
      api_secret: "test-secret",
      timeout: 300000,
    });
  });

  it("exports the configured Cloudinary instance", async () => {
    const { default: cloudinary } = await import("./cloudinary.js");

    expect(cloudinary).toBeDefined();
    expect(cloudinary.config).toBe(configMock);
  });

  it("supports missing environment variables without crashing during configuration", async () => {
    delete process.env.CLOUDINARY_CLOUD_NAME;
    delete process.env.CLOUDINARY_API_KEY;
    delete process.env.CLOUDINARY_API_SECRET;

    await import("./cloudinary.js");

    expect(configMock).toHaveBeenCalledWith({
      cloud_name: undefined,
      api_key: undefined,
      api_secret: undefined,
      timeout: 300000,
    });
  });
});
