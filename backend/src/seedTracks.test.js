
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("dotenv", () => ({
  default: {
    config: vi.fn(),
  },
}));

vi.mock("mongoose", () => ({
  default: {
    connect: vi.fn(),
    disconnect: vi.fn(),
    connection: {
      readyState: 1,
    },
  },
}));

vi.mock("./models/Track.js", () => ({
  default: {
    deleteMany: vi.fn(),
    insertMany: vi.fn(),
  },
}));

import mongoose from "mongoose";
import Track from "./models/Track.js";
import { seedTracks, sampleTracks } from "./seedTracks.js";

describe("seedTracks", () => {
  let consoleLog;
  let consoleError;

  beforeEach(() => {
    vi.clearAllMocks();

    mongoose.connection.readyState = 1;
    mongoose.connect.mockResolvedValue({});
    mongoose.disconnect.mockResolvedValue({});
    Track.deleteMany.mockResolvedValue({ deletedCount: 3 });
    Track.insertMany.mockResolvedValue(sampleTracks);

    consoleLog = vi.spyOn(console, "log").mockImplementation(() => {});
    consoleError = vi.spyOn(console, "error").mockImplementation(() => {});

    process.exitCode = 0;
  });

  afterEach(() => {
    consoleLog.mockRestore();
    consoleError.mockRestore();
    process.exitCode = 0;
  });

  it("connects to MongoDB successfully", async () => {
    await seedTracks();

    expect(mongoose.connect).toHaveBeenCalledWith(
      process.env.MONGODB_URI
    );
  });

  it("deletes only existing demo tracks", async () => {
    await seedTracks();

    expect(Track.deleteMany).toHaveBeenCalledWith({
      artist: "SONARA Demo",
    });
  });

  it("inserts all sample tracks", async () => {
    await seedTracks();

    expect(Track.insertMany).toHaveBeenCalledWith(sampleTracks);
    expect(sampleTracks).toHaveLength(3);
  });

  it("logs success after inserting tracks", async () => {
    await seedTracks();

    expect(consoleLog).toHaveBeenCalledWith(
      "Demo tracks inserted successfully!"
    );
  });

  it("disconnects from MongoDB after successful seeding", async () => {
    await seedTracks();

    expect(mongoose.disconnect).toHaveBeenCalled();
  });

  it("handles MongoDB connection failure", async () => {
    mongoose.connect.mockRejectedValue(
      new Error("Connection failed")
    );

    await seedTracks();

    expect(consoleError).toHaveBeenCalledWith(
      "Seed failed:",
      "Connection failed"
    );

    expect(process.exitCode).toBe(1);
    expect(Track.deleteMany).not.toHaveBeenCalled();
  });

  it("handles deleteMany failure", async () => {
    Track.deleteMany.mockRejectedValue(
      new Error("Delete failed")
    );

    await seedTracks();

    expect(consoleError).toHaveBeenCalledWith(
      "Seed failed:",
      "Delete failed"
    );

    expect(process.exitCode).toBe(1);
    expect(Track.insertMany).not.toHaveBeenCalled();
  });

  it("handles insertMany failure", async () => {
    Track.insertMany.mockRejectedValue(
      new Error("Insert failed")
    );

    await seedTracks();

    expect(consoleError).toHaveBeenCalledWith(
      "Seed failed:",
      "Insert failed"
    );

    expect(process.exitCode).toBe(1);
  });

  it("does not disconnect if MongoDB is already disconnected", async () => {
    mongoose.connection.readyState = 0;

    mongoose.connect.mockRejectedValue(
      new Error("Connection failed")
    );

    await seedTracks();

    expect(mongoose.disconnect).not.toHaveBeenCalled();
  });

  it("does not disconnect when connection readyState is 0 after seeding", async () => {
    mongoose.connection.readyState = 0;

    await seedTracks();

    expect(Track.deleteMany).toHaveBeenCalled();
    expect(Track.insertMany).toHaveBeenCalled();
    expect(mongoose.disconnect).not.toHaveBeenCalled();
  });

  it("disconnects when connection readyState is not 0", async () => {
    mongoose.connection.readyState = 2;

    await seedTracks();

    expect(mongoose.disconnect).toHaveBeenCalled();
  });

  it("handles disconnect failure", async () => {
    mongoose.disconnect.mockRejectedValue(
      new Error("Disconnect failed")
    );

    await expect(seedTracks()).rejects.toThrow(
      "Disconnect failed"
    );
  });


  it("handles missing MongoDB URI", async () => {
    const originalUri = process.env.MONGODB_URI;
    delete process.env.MONGODB_URI;

    mongoose.connect.mockRejectedValue(
      new Error("MongoDB URI is required")
    );

    await seedTracks();

    expect(mongoose.connect).toHaveBeenCalledWith(undefined);
    expect(consoleError).toHaveBeenCalledWith(
      "Seed failed:",
      "MongoDB URI is required"
    );

    expect(process.exitCode).toBe(1);

    process.env.MONGODB_URI = originalUri;
  });

  it("does not insert tracks when deleteMany fails", async () => {
    Track.deleteMany.mockRejectedValue(
      new Error("Unable to delete demo tracks")
    );

    await seedTracks();

    expect(Track.insertMany).not.toHaveBeenCalled();
    expect(consoleError).toHaveBeenCalledWith(
      "Seed failed:",
      "Unable to delete demo tracks"
    );

    expect(process.exitCode).toBe(1);
  });

  it("disconnects after insertMany failure when database is connected", async () => {
    mongoose.connection.readyState = 1;

    Track.insertMany.mockRejectedValue(
      new Error("Insertion failed")
    );

    await seedTracks();

    expect(consoleError).toHaveBeenCalledWith(
      "Seed failed:",
      "Insertion failed"
    );

    expect(mongoose.disconnect).toHaveBeenCalled();
    expect(process.exitCode).toBe(1);
  });

  it("does not disconnect when MongoDB connection fails and readyState is zero", async () => {
    mongoose.connection.readyState = 0;

    mongoose.connect.mockRejectedValue(
      new Error("Connection unavailable")
    );

    await seedTracks();

    expect(mongoose.disconnect).not.toHaveBeenCalled();
    expect(Track.deleteMany).not.toHaveBeenCalled();
    expect(Track.insertMany).not.toHaveBeenCalled();
  });

  it("inserts exactly three sample tracks", async () => {
    await seedTracks();

    expect(Track.insertMany).toHaveBeenCalledTimes(1);
    expect(Track.insertMany).toHaveBeenCalledWith(sampleTracks);
    expect(sampleTracks).toHaveLength(3);
  });

  it("keeps demo tracks with expected default fields", () => {
    expect(sampleTracks.every((track) =>
      track.artist === "SONARA Demo" &&
      track.audioUrl === "" &&
      track.coverUrl === ""
    )).toBe(true);
  });

});
