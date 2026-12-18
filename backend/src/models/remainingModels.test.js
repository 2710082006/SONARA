
import { describe, it, expect } from "vitest";
import mongoose from "mongoose";

import LoungeMessage from "./LoungeMessage.js";
import Playlist from "./Playlist.js";
import QueueVote from "./QueueVote.js";
import Soundclash from "./Soundclash.js";
import SoundclashVote from "./SoundclashVote.js";
import Track, { camelotKeys } from "./Track.js";
import User from "./User.js";

const id = () => new mongoose.Types.ObjectId();

const validTrack = {
  title: "Neon Horizon",
  artist: "SONARA",
  bpm: 120,
  camelotKey: "8A",
  energy: 0.7,
  valence: 0.6,
};

const validUser = {
  username: "testuser",
  email: "TEST@EMAIL.COM",
  passwordHash: "hashed-password",
};

// ===============================
// LOUNGE MESSAGE
// ===============================

describe("LoungeMessage Model", () => {
  const validData = {
    loungeId: id(),
    senderId: id(),
    senderName: "DJ Test",
    message: "Hello everyone",
  };

  it("creates a valid lounge message", () => {
    const message = new LoungeMessage(validData);

    expect(message.message).toBe("Hello everyone");
    expect(message.senderName).toBe("DJ Test");
  });

  it("requires loungeId, senderId, senderName and message", () => {
    const message = new LoungeMessage({});
    const error = message.validateSync();

    expect(error.errors.loungeId).toBeDefined();
    expect(error.errors.senderId).toBeDefined();
    expect(error.errors.senderName).toBeDefined();
    expect(error.errors.message).toBeDefined();
  });

  it("trims sender name and message", () => {
    const message = new LoungeMessage({
      ...validData,
      senderName: "  DJ Test  ",
      message: "  Hello  ",
    });

    expect(message.senderName).toBe("DJ Test");
    expect(message.message).toBe("Hello");
  });

  it("rejects empty messages", () => {
    const message = new LoungeMessage({
      ...validData,
      message: "   ",
    });

    expect(message.validateSync().errors.message).toBeDefined();
  });

  it("rejects messages longer than 1000 characters", () => {
    const message = new LoungeMessage({
      ...validData,
      message: "A".repeat(1001),
    });

    expect(message.validateSync().errors.message).toBeDefined();
  });

  it("rejects sender names longer than 80 characters", () => {
    const message = new LoungeMessage({
      ...validData,
      senderName: "A".repeat(81),
    });

    expect(message.validateSync().errors.senderName).toBeDefined();
  });

  it("defines loungeId and compound indexes", () => {
    const indexes = LoungeMessage.schema.indexes();

    expect(LoungeMessage.schema.path("loungeId").options.index).toBe(true);

    expect(indexes).toContainEqual([
      { loungeId: 1, createdAt: -1 },
      {},
    ]);
  });
});

// ===============================
// PLAYLIST
// ===============================

describe("Playlist Model", () => {
  const validData = {
    name: "My Playlist",
    owner: id(),
  };

  it("creates a valid playlist", () => {
    const playlist = new Playlist(validData);

    expect(playlist.name).toBe("My Playlist");
    expect(playlist.owner.toString()).toBe(validData.owner.toString());
  });

  it("requires playlist name and owner", () => {
    const playlist = new Playlist({});
    const error = playlist.validateSync();

    expect(error.errors.name).toBeDefined();
    expect(error.errors.owner).toBeDefined();
  });

  it("trims playlist name", () => {
    const playlist = new Playlist({
      ...validData,
      name: "  My Playlist  ",
    });

    expect(playlist.name).toBe("My Playlist");
  });

  it("rejects playlist names longer than 60 characters", () => {
    const playlist = new Playlist({
      ...validData,
      name: "A".repeat(61),
    });

    expect(playlist.validateSync().errors.name).toBeDefined();
  });

  it("defaults description to empty string", () => {
    const playlist = new Playlist(validData);

    expect(playlist.description).toBe("");
  });

  it("rejects descriptions longer than 250 characters", () => {
    const playlist = new Playlist({
      ...validData,
      description: "A".repeat(251),
    });

    expect(playlist.validateSync().errors.description).toBeDefined();
  });

  it("defaults coverImage to empty string", () => {
    const playlist = new Playlist(validData);

    expect(playlist.coverImage).toBe("");
  });

  it("defaults visibility to private", () => {
    const playlist = new Playlist(validData);

    expect(playlist.visibility).toBe("private");
  });

  it("accepts public visibility", () => {
    const playlist = new Playlist({
      ...validData,
      visibility: "public",
    });

    expect(playlist.validateSync()).toBeUndefined();
  });

  it("rejects invalid visibility", () => {
    const playlist = new Playlist({
      ...validData,
      visibility: "friends",
    });

    expect(playlist.validateSync().errors.visibility).toBeDefined();
  });

  it("defaults tracks to empty array", () => {
    const playlist = new Playlist(validData);

    expect(playlist.tracks).toEqual([]);
  });

  it("accepts Track ObjectIds", () => {
    const trackId = id();
    const playlist = new Playlist({
      ...validData,
      tracks: [trackId],
    });

    expect(playlist.tracks[0].toString()).toBe(trackId.toString());
  });

  it("defines owner index", () => {
    expect(Playlist.schema.path("owner").options.index).toBe(true);
  });

  it("defines shareId as unique and sparse", () => {
    const options = Playlist.schema.path("shareId").options;

    expect(options.unique).toBe(true);
    expect(options.sparse).toBe(true);
  });
});

// ===============================
// QUEUE VOTE
// ===============================

describe("QueueVote Model", () => {
  const validData = {
    loungeId: id(),
    trackId: id(),
    userId: id(),
  };

  it("creates a valid queue vote", () => {
    const vote = new QueueVote(validData);

    expect(vote.loungeId).toBeDefined();
    expect(vote.trackId).toBeDefined();
    expect(vote.userId).toBeDefined();
  });

  it("requires all three references", () => {
    const vote = new QueueVote({});
    const error = vote.validateSync();

    expect(error.errors.loungeId).toBeDefined();
    expect(error.errors.trackId).toBeDefined();
    expect(error.errors.userId).toBeDefined();
  });

  it("defines loungeId index", () => {
    expect(QueueVote.schema.path("loungeId").options.index).toBe(true);
  });

  it("defines unique compound index for one vote per user per track", () => {
    const indexes = QueueVote.schema.indexes();

    expect(indexes).toContainEqual([
      { loungeId: 1, trackId: 1, userId: 1 },
      { unique: true },
    ]);
  });
});

// ===============================
// SOUNDCLASH
// ===============================

describe("Soundclash Model", () => {
  const validData = {
    loungeId: id(),
    createdBy: id(),
    candidateTracks: [id(), id()],
    startsAt: new Date(),
    endsAt: new Date(Date.now() + 60000),
  };

  it("creates a valid Soundclash", () => {
    const clash = new Soundclash(validData);

    expect(clash.loungeId).toBeDefined();
    expect(clash.createdBy).toBeDefined();
    expect(clash.candidateTracks).toHaveLength(2);
  });

  it("requires loungeId, createdBy, startsAt and endsAt", () => {
    const clash = new Soundclash({});
    const error = clash.validateSync();

    expect(error.errors.loungeId).toBeDefined();
    expect(error.errors.createdBy).toBeDefined();
    expect(error.errors.startsAt).toBeDefined();
    expect(error.errors.endsAt).toBeDefined();
  });

  it("defaults status to active", () => {
    const clash = new Soundclash(validData);

    expect(clash.status).toBe("active");
  });

  it("accepts completed and cancelled statuses", () => {
    for (const status of ["completed", "cancelled"]) {
      const clash = new Soundclash({
        ...validData,
        status,
      });

      expect(clash.validateSync()).toBeUndefined();
    }
  });

  it("rejects invalid status", () => {
    const clash = new Soundclash({
      ...validData,
      status: "pending",
    });

    expect(clash.validateSync().errors.status).toBeDefined();
  });

  it("defaults durationSeconds to 60", () => {
    const clash = new Soundclash(validData);

    expect(clash.durationSeconds).toBe(60);
  });

  it("rejects duration below 10 seconds", () => {
    const clash = new Soundclash({
      ...validData,
      durationSeconds: 5,
    });

    expect(clash.validateSync().errors.durationSeconds).toBeDefined();
  });

  it("accepts duration of at least 10 seconds", () => {
    const clash = new Soundclash({
      ...validData,
      durationSeconds: 10,
    });

    expect(clash.validateSync()).toBeUndefined();
  });

  it("defaults winnerTrack and completedAt to null", () => {
    const clash = new Soundclash(validData);

    expect(clash.winnerTrack).toBeNull();
    expect(clash.completedAt).toBeNull();
  });

  it("defines lounge and status compound index", () => {
    expect(Soundclash.schema.indexes()).toContainEqual([
      { loungeId: 1, status: 1 },
      {},
    ]);
  });

  it("defines endsAt index", () => {
    expect(Soundclash.schema.path("endsAt").options.index).toBe(true);
  });
});

// ===============================
// SOUNDCLASH VOTE
// ===============================

describe("SoundclashVote Model", () => {
  const validData = {
    soundclashId: id(),
    loungeId: id(),
    userId: id(),
    trackId: id(),
  };

  it("creates a valid Soundclash vote", () => {
    const vote = new SoundclashVote(validData);

    expect(vote.soundclashId).toBeDefined();
    expect(vote.loungeId).toBeDefined();
    expect(vote.userId).toBeDefined();
    expect(vote.trackId).toBeDefined();
  });

  it("requires all four references", () => {
    const vote = new SoundclashVote({});
    const error = vote.validateSync();

    expect(error.errors.soundclashId).toBeDefined();
    expect(error.errors.loungeId).toBeDefined();
    expect(error.errors.userId).toBeDefined();
    expect(error.errors.trackId).toBeDefined();
  });

  it("defines unique index for one vote per member per Soundclash", () => {
    expect(SoundclashVote.schema.indexes()).toContainEqual([
      { soundclashId: 1, userId: 1 },
      { unique: true },
    ]);
  });
});

// ===============================
// TRACK
// ===============================

describe("Track Model", () => {
  it("creates a valid track", () => {
    const track = new Track(validTrack);

    expect(track.title).toBe("Neon Horizon");
    expect(track.artist).toBe("SONARA");
    expect(track.bpm).toBe(120);
  });

  it("requires title, artist, bpm, camelotKey, energy and valence", () => {
    const track = new Track({});
    const error = track.validateSync();

    for (const field of [
      "title",
      "artist",
      "bpm",
      "camelotKey",
      "energy",
      "valence",
    ]) {
      expect(error.errors[field]).toBeDefined();
    }
  });

  it("trims title and artist", () => {
    const track = new Track({
      ...validTrack,
      title: "  Neon Horizon  ",
      artist: "  SONARA  ",
    });

    expect(track.title).toBe("Neon Horizon");
    expect(track.artist).toBe("SONARA");
  });

  it("rejects title longer than 150 characters", () => {
    const track = new Track({
      ...validTrack,
      title: "A".repeat(151),
    });

    expect(track.validateSync().errors.title).toBeDefined();
  });

  it("defaults genre to Electronic", () => {
    const track = new Track(validTrack);

    expect(track.genre).toBe("Electronic");
  });

  it("defaults media fields to empty strings", () => {
    const track = new Track(validTrack);

    expect(track.audioUrl).toBe("");
    expect(track.audioPublicId).toBe("");
    expect(track.coverUrl).toBe("");
    expect(track.coverPublicId).toBe("");
  });

  it("rejects BPM below 1", () => {
    const track = new Track({
      ...validTrack,
      bpm: 0,
    });

    expect(track.validateSync().errors.bpm).toBeDefined();
  });

  it("rejects BPM above 300", () => {
    const track = new Track({
      ...validTrack,
      bpm: 301,
    });

    expect(track.validateSync().errors.bpm).toBeDefined();
  });

  it("accepts BPM boundaries", () => {
    for (const bpm of [1, 300]) {
      const track = new Track({
        ...validTrack,
        bpm,
      });

      expect(track.validateSync()).toBeUndefined();
    }
  });

  it("supports all 24 Camelot keys", () => {
    expect(camelotKeys).toHaveLength(24);

    for (const key of camelotKeys) {
      const track = new Track({
        ...validTrack,
        camelotKey: key,
      });

      expect(track.validateSync()).toBeUndefined();
    }
  });

  it("rejects invalid Camelot key", () => {
    const track = new Track({
      ...validTrack,
      camelotKey: "13A",
    });

    expect(track.validateSync().errors.camelotKey).toBeDefined();
  });

  it("rejects energy outside 0 to 1", () => {
    const track = new Track({
      ...validTrack,
      energy: 1.5,
    });

    expect(track.validateSync().errors.energy).toBeDefined();
  });

  it("rejects valence outside 0 to 1", () => {
    const track = new Track({
      ...validTrack,
      valence: -0.1,
    });

    expect(track.validateSync().errors.valence).toBeDefined();
  });

  it("accepts energy and valence boundaries", () => {
    const track = new Track({
      ...validTrack,
      energy: 0,
      valence: 1,
    });

    expect(track.validateSync()).toBeUndefined();
  });
});

// ===============================
// USER
// ===============================

describe("User Model", () => {
  it("creates a valid user", () => {
    const user = new User(validUser);

    expect(user.username).toBe("testuser");
    expect(user.passwordHash).toBe("hashed-password");
  });

  it("requires username, email and passwordHash", () => {
    const user = new User({});
    const error = user.validateSync();

    expect(error.errors.username).toBeDefined();
    expect(error.errors.email).toBeDefined();
    expect(error.errors.passwordHash).toBeDefined();
  });

  it("trims username", () => {
    const user = new User({
      ...validUser,
      username: "  testuser  ",
    });

    expect(user.username).toBe("testuser");
  });

  it("rejects usernames shorter than 3 characters", () => {
    const user = new User({
      ...validUser,
      username: "ab",
    });

    expect(user.validateSync().errors.username).toBeDefined();
  });

  it("rejects usernames longer than 30 characters", () => {
    const user = new User({
      ...validUser,
      username: "a".repeat(31),
    });

    expect(user.validateSync().errors.username).toBeDefined();
  });

  it("converts email to lowercase and trims it", () => {
    const user = new User(validUser);

    expect(user.email).toBe("test@email.com");
  });

  it("rejects email longer than 254 characters", () => {
    const user = new User({
      ...validUser,
      email: `${"a".repeat(250)}@test.com`,
    });

    expect(user.validateSync().errors.email).toBeDefined();
  });

  it("defaults role to Listener", () => {
    const user = new User(validUser);

    expect(user.role).toBe("Listener");
  });

  it("accepts all supported roles", () => {
    for (const role of ["Listener", "Co-DJ", "Host", "Admin"]) {
      const user = new User({
        ...validUser,
        role,
      });

      expect(user.validateSync()).toBeUndefined();
    }
  });

  it("rejects invalid role", () => {
    const user = new User({
      ...validUser,
      role: "SuperAdmin",
    });

    expect(user.validateSync().errors.role).toBeDefined();
  });

  it("defaults refreshTokenHash to null", () => {
    const user = new User(validUser);

    expect(user.refreshTokenHash).toBeNull();
  });

  it("defaults recentlyPlayed and trackFeedback to empty arrays", () => {
    const user = new User(validUser);

    expect(user.recentlyPlayed).toEqual([]);
    expect(user.trackFeedback).toEqual([]);
  });

  it("accepts recently played tracks", () => {
    const trackId = id();

    const user = new User({
      ...validUser,
      recentlyPlayed: [{ track: trackId }],
    });

    expect(user.recentlyPlayed).toHaveLength(1);
    expect(user.recentlyPlayed[0].track.toString()).toBe(
      trackId.toString()
    );
    expect(user.recentlyPlayed[0].playedAt).toBeInstanceOf(Date);
  });

  it("accepts like and dislike feedback", () => {
    for (const rating of ["like", "dislike"]) {
      const user = new User({
        ...validUser,
        trackFeedback: [{ track: id(), rating }],
      });

      expect(user.validateSync()).toBeUndefined();
    }
  });

  it("rejects invalid feedback rating", () => {
    const user = new User({
      ...validUser,
      trackFeedback: [{ track: id(), rating: "neutral" }],
    });

    expect(user.validateSync().errors["trackFeedback.0.rating"]).toBeDefined();
  });

  it("hides passwordHash and refreshTokenHash by default", () => {
    expect(User.schema.path("passwordHash").options.select).toBe(false);
    expect(User.schema.path("refreshTokenHash").options.select).toBe(false);
  });

  it("defines email as unique", () => {
    expect(User.schema.path("email").options.unique).toBe(true);
  });
});
