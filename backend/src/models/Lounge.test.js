
import { describe, it, expect } from "vitest";
import mongoose from "mongoose";
import Lounge from "./Lounge.js";

describe("Lounge Model", () => {
  const validHostId = new mongoose.Types.ObjectId();
  const validUserId = new mongoose.Types.ObjectId();
  const validTrackId = new mongoose.Types.ObjectId();

  const validLoungeData = {
    name: "Test Lounge",
    hostId: validHostId,
  };

  it("creates a lounge with valid data", () => {
    const lounge = new Lounge(validLoungeData);

    expect(lounge.name).toBe("Test Lounge");
    expect(lounge.hostId.toString()).toBe(validHostId.toString());
  });

  it("requires lounge name", () => {
    const lounge = new Lounge({
      hostId: validHostId,
    });

    const error = lounge.validateSync();

    expect(error.errors.name).toBeDefined();
    expect(error.errors.name.kind).toBe("required");
  });

  it("requires hostId", () => {
    const lounge = new Lounge({
      name: "Test Lounge",
    });

    const error = lounge.validateSync();

    expect(error.errors.hostId).toBeDefined();
    expect(error.errors.hostId.kind).toBe("required");
  });

  it("trims lounge name", () => {
    const lounge = new Lounge({
      name: "  Test Lounge  ",
      hostId: validHostId,
    });

    expect(lounge.name).toBe("Test Lounge");
  });

  it("rejects lounge names shorter than 3 characters", () => {
    const lounge = new Lounge({
      name: "AB",
      hostId: validHostId,
    });

    const error = lounge.validateSync();

    expect(error.errors.name).toBeDefined();
    expect(error.errors.name.kind).toBe("minlength");
  });

  it("rejects lounge names longer than 60 characters", () => {
    const lounge = new Lounge({
      name: "A".repeat(61),
      hostId: validHostId,
    });

    const error = lounge.validateSync();

    expect(error.errors.name).toBeDefined();
    expect(error.errors.name.kind).toBe("maxlength");
  });

  it("generates an uppercase invite code by default", () => {
    const lounge = new Lounge(validLoungeData);

    expect(lounge.inviteCode).toMatch(/^[A-F0-9]{8}$/);
  });

  it("generates different invite codes for different lounges", () => {
    const firstLounge = new Lounge(validLoungeData);
    const secondLounge = new Lounge(validLoungeData);

    expect(firstLounge.inviteCode).not.toBe(secondLounge.inviteCode);
  });

  it("defaults status to active", () => {
    const lounge = new Lounge(validLoungeData);

    expect(lounge.status).toBe("active");
  });

  it("allows ended status", () => {
    const lounge = new Lounge({
      ...validLoungeData,
      status: "ended",
    });

    expect(lounge.validateSync()).toBeUndefined();
  });

  it("rejects invalid lounge status", () => {
    const lounge = new Lounge({
      ...validLoungeData,
      status: "paused",
    });

    const error = lounge.validateSync();

    expect(error.errors.status).toBeDefined();
    expect(error.errors.status.kind).toBe("enum");
  });

  it("defaults currentTrack to null", () => {
    const lounge = new Lounge(validLoungeData);

    expect(lounge.currentTrack).toBeNull();
  });

  it("accepts a valid currentTrack ObjectId", () => {
    const lounge = new Lounge({
      ...validLoungeData,
      currentTrack: validTrackId,
    });

    expect(lounge.currentTrack.toString()).toBe(
      validTrackId.toString()
    );
  });

  it("defaults queue to an empty array", () => {
    const lounge = new Lounge(validLoungeData);

    expect(lounge.queue).toEqual([]);
  });

  it("accepts Track ObjectIds in queue", () => {
    const lounge = new Lounge({
      ...validLoungeData,
      queue: [validTrackId],
    });

    expect(lounge.queue).toHaveLength(1);
    expect(lounge.queue[0].toString()).toBe(
      validTrackId.toString()
    );
  });

  it("defaults participants to an empty array", () => {
    const lounge = new Lounge(validLoungeData);

    expect(lounge.participants).toEqual([]);
  });

  it("defaults participant role to Listener", () => {
    const lounge = new Lounge({
      ...validLoungeData,
      participants: [{ userId: validUserId }],
    });

    expect(lounge.participants[0].role).toBe("Listener");
  });

  it("accepts Host participant role", () => {
    const lounge = new Lounge({
      ...validLoungeData,
      participants: [{
        userId: validUserId,
        role: "Host",
      }],
    });

    expect(lounge.validateSync()).toBeUndefined();
  });

  it("accepts Co-DJ participant role", () => {
    const lounge = new Lounge({
      ...validLoungeData,
      participants: [{
        userId: validUserId,
        role: "Co-DJ",
      }],
    });

    expect(lounge.validateSync()).toBeUndefined();
  });

  it("accepts Listener participant role", () => {
    const lounge = new Lounge({
      ...validLoungeData,
      participants: [{
        userId: validUserId,
        role: "Listener",
      }],
    });

    expect(lounge.validateSync()).toBeUndefined();
  });

  it("rejects invalid participant role", () => {
    const lounge = new Lounge({
      ...validLoungeData,
      participants: [{
        userId: validUserId,
        role: "Admin",
      }],
    });

    const error = lounge.validateSync();

    expect(error.errors["participants.0.role"]).toBeDefined();
    expect(error.errors["participants.0.role"].kind).toBe("enum");
  });

  it("requires participant userId", () => {
    const lounge = new Lounge({
      ...validLoungeData,
      participants: [{
        role: "Listener",
      }],
    });

    const error = lounge.validateSync();

    expect(error.errors["participants.0.userId"]).toBeDefined();
  });

  it("assigns joinedAt to participants by default", () => {
    const lounge = new Lounge({
      ...validLoungeData,
      participants: [{ userId: validUserId }],
    });

    expect(lounge.participants[0].joinedAt).toBeInstanceOf(Date);
  });

  it("enables timestamps", () => {
    expect(Lounge.schema.options.timestamps).toBe(true);
  });

  it("uses the correct model name", () => {
    expect(Lounge.modelName).toBe("Lounge");
  });

  it("defines inviteCode as unique and indexed", () => {
    const inviteCodePath = Lounge.schema.path("inviteCode");

    expect(inviteCodePath.options.unique).toBe(true);
    expect(inviteCodePath.options.index).toBe(true);
  });
});
