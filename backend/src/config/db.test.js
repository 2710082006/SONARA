
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("mongoose", () => ({
  default: {
    connect: vi.fn(),
  },
}));

import mongoose from "mongoose";
import { connectDB } from "./db.js";

describe("connectDB", () => {
  let consoleLog;
  let consoleError;

  beforeEach(() => {
    vi.clearAllMocks();

    process.env.MONGODB_URI = "mongodb://localhost:27017/sonara";

    consoleLog = vi.spyOn(console, "log").mockImplementation(() => {});
    consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    consoleLog.mockRestore();
    consoleError.mockRestore();
  });

  it("connects to MongoDB successfully", async () => {
    mongoose.connect.mockResolvedValue({});

    await connectDB();

    expect(mongoose.connect).toHaveBeenCalledWith(
      "mongodb://localhost:27017/sonara"
    );
  });

  it("logs success after connecting", async () => {
    mongoose.connect.mockResolvedValue({});

    await connectDB();

    expect(consoleLog).toHaveBeenCalledWith(
      "✅ MongoDB connected successfully"
    );
  });

  it("logs an error when connection fails", async () => {
    mongoose.connect.mockRejectedValue(
      new Error("Database unavailable")
    );

    await expect(connectDB()).rejects.toThrow(
      "Database unavailable"
    );

    expect(consoleError).toHaveBeenCalledWith(
      "❌ MongoDB connection failed:",
      "Database unavailable"
    );
  });

  it("rethrows the original database error", async () => {
    const databaseError = new Error("Connection timeout");

    mongoose.connect.mockRejectedValue(databaseError);

    await expect(connectDB()).rejects.toBe(databaseError);
  });
});
