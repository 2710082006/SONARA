
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../models/Soundclash.js", () => ({
  default: {
    findById: vi.fn(),
    findOneAndUpdate: vi.fn(),
    updateOne: vi.fn(),
    find: vi.fn(),
  },
}));

vi.mock("../models/SoundclashVote.js", () => ({
  default: {
    aggregate: vi.fn(),
  },
}));

vi.mock("../models/Lounge.js", () => ({
  default: {
    findOneAndUpdate: vi.fn(),
  },
}));

import Soundclash from "../models/Soundclash.js";
import SoundclashVote from "../models/SoundclashVote.js";
import Lounge from "../models/Lounge.js";

import {
  finishSoundclash,
  recoverExpiredSoundclashes,
} from "./soundclashService.js";

const validId = "507f1f77bcf86cd799439011";

function createBattle(overrides = {}) {
  return {
    _id: validId,
    loungeId: "lounge123",
    status: "active",
    endsAt: new Date(Date.now() - 1000),
    ...overrides,
  };
}

function createLounge() {
  return {
    _id: "lounge123",
    currentTrack: { title: "Current Track" },
    queue: [],
    populate: vi.fn().mockResolvedValue(undefined),
  };
}

function createFinalBattle() {
  const finalBattle = {
    _id: validId,
    status: "completed",
    winnerTrack: { title: "Winner" },
  };

  const query = {
    populate: vi.fn().mockReturnThis(),
    then: (resolve, reject) =>
      Promise.resolve(finalBattle).then(resolve, reject),
  };

  return { finalBattle, query };
}

function createIO() {
  const room = {
    emit: vi.fn(),
  };

  return {
    to: vi.fn().mockReturnValue(room),
    room,
  };
}

async function prepareSuccessfulCompletion({
  battle = createBattle(),
  results = [{ _id: "track1", votes: 5 }],
  io,
} = {}) {
  const lounge = createLounge();
  const { finalBattle, query } = createFinalBattle();

  Soundclash.findById
    .mockResolvedValueOnce(battle)
    .mockReturnValueOnce(query);

  Soundclash.findOneAndUpdate.mockResolvedValue(battle);
  SoundclashVote.aggregate.mockResolvedValue(results);
  Lounge.findOneAndUpdate.mockResolvedValue(lounge);
  Soundclash.updateOne.mockResolvedValue({ modifiedCount: 1 });

  const result = await finishSoundclash(validId, io);

  return {
    result,
    lounge,
    finalBattle,
    battle,
  };
}

describe("soundclashService", () => {
  beforeEach(() => {
    // Reset both call history and pending mock implementations.
    vi.resetAllMocks();
  });

  describe("finishSoundclash", () => {
    it("returns null for an invalid ObjectId", async () => {
      await expect(
        finishSoundclash("invalid-id")
      ).resolves.toBeNull();

      expect(Soundclash.findById).not.toHaveBeenCalled();
    });

    it("returns null when the battle does not exist", async () => {
      Soundclash.findById.mockResolvedValue(null);

      await expect(
        finishSoundclash(validId)
      ).resolves.toBeNull();
    });

    it.each(["completed", "cancelled"])(
      "returns an already %s battle without processing it",
      async (status) => {
        const battle = createBattle({ status });

        Soundclash.findById.mockResolvedValue(battle);

        await expect(
          finishSoundclash(validId)
        ).resolves.toBe(battle);

        expect(
          SoundclashVote.aggregate
        ).not.toHaveBeenCalled();

        expect(
          Lounge.findOneAndUpdate
        ).not.toHaveBeenCalled();
      }
    );

    it("returns an active battle whose end time is still in the future", async () => {
      const battle = createBattle({
        endsAt: new Date(Date.now() + 60_000),
      });

      Soundclash.findById.mockResolvedValue(battle);

      await expect(
        finishSoundclash(validId)
      ).resolves.toBe(battle);

      expect(
        Soundclash.findOneAndUpdate
      ).not.toHaveBeenCalled();

      expect(
        SoundclashVote.aggregate
      ).not.toHaveBeenCalled();
    });

    it("returns the latest battle when another process has claimed completion", async () => {
      const battle = createBattle();

      Soundclash.findById
        .mockResolvedValueOnce(battle)
        .mockResolvedValueOnce({
          ...battle,
          status: "completed",
        });

      Soundclash.findOneAndUpdate.mockResolvedValue(null);

      const result = await finishSoundclash(validId);

      expect(result.status).toBe("completed");

      expect(
        Soundclash.findById
      ).toHaveBeenCalledTimes(2);

      expect(
        SoundclashVote.aggregate
      ).not.toHaveBeenCalled();
    });

    it("completes a battle and adds the winning track to the lounge queue", async () => {
      const { result, lounge } =
        await prepareSuccessfulCompletion();

      expect(result.status).toBe("completed");

      expect(
        Soundclash.findOneAndUpdate
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          _id: validId,
          status: "active",
          endsAt: expect.objectContaining({
            $lte: expect.any(Date),
          }),
        }),
        {
          $set: {
            status: "completing",
          },
        },
        {
          new: true,
        }
      );

      expect(
        Lounge.findOneAndUpdate
      ).toHaveBeenCalledWith(
        {
          _id: "lounge123",
          status: "active",
        },
        {
          $addToSet: {
            queue: "track1",
          },
        },
        {
          new: true,
        }
      );

      expect(
        Soundclash.updateOne
      ).toHaveBeenCalledWith(
        {
          _id: validId,
          status: "completing",
        },
        {
          $set: expect.objectContaining({
            status: "completed",
            winnerTrack: "track1",
            completedAt: expect.any(Date),
          }),
        }
      );

      expect(
        lounge.populate
      ).toHaveBeenCalledWith("currentTrack");

      expect(
        lounge.populate
      ).toHaveBeenCalledWith("queue");
    });

    it("does not select a winner when the vote count is tied", async () => {
      const results = [
        { _id: "track1", votes: 4 },
        { _id: "track2", votes: 4 },
      ];

      await prepareSuccessfulCompletion({ results });

      expect(
        Lounge.findOneAndUpdate
      ).toHaveBeenCalledWith(
        {
          _id: "lounge123",
          status: "active",
        },
        {
          $set: {},
        },
        {
          new: true,
        }
      );

      expect(
        Soundclash.updateOne
      ).toHaveBeenCalledWith(
        {
          _id: validId,
          status: "completing",
        },
        {
          $set: expect.objectContaining({
            status: "completed",
            winnerTrack: null,
          }),
        }
      );
    });

    it("does not select a winner when there are no votes", async () => {
      await prepareSuccessfulCompletion({
        results: [],
      });

      expect(
        Lounge.findOneAndUpdate
      ).toHaveBeenCalledWith(
        {
          _id: "lounge123",
          status: "active",
        },
        {
          $set: {},
        },
        {
          new: true,
        }
      );
    });

    it("throws when the active lounge cannot be found", async () => {
      const battle = createBattle();
      const { query } = createFinalBattle();

      Soundclash.findById
        .mockResolvedValueOnce(battle)
        .mockReturnValueOnce(query);

      Soundclash.findOneAndUpdate.mockResolvedValue(battle);

      SoundclashVote.aggregate.mockResolvedValue([
        { _id: "track1", votes: 3 },
      ]);

      Lounge.findOneAndUpdate.mockResolvedValue(null);

      await expect(
        finishSoundclash(validId)
      ).rejects.toThrow(
        "Active lounge not found while finishing Soundclash."
      );

      expect(
        Soundclash.updateOne
      ).not.toHaveBeenCalled();
    });

    it("emits completion and queue update events when Socket.IO is provided", async () => {
      const io = createIO();

      const {
        result,
        finalBattle,
      } = await prepareSuccessfulCompletion({
        io,
      });

      expect(result).toEqual(finalBattle);

      expect(io.to).toHaveBeenCalledTimes(2);

      expect(io.to).toHaveBeenNthCalledWith(
        1,
        "lounge:lounge123"
      );

      expect(io.to).toHaveBeenNthCalledWith(
        2,
        "lounge:lounge123"
      );

      expect(
        io.room.emit
      ).toHaveBeenCalledTimes(2);

      expect(
        io.room.emit
      ).toHaveBeenNthCalledWith(
        1,
        "soundclash.completed",
        expect.objectContaining({
          soundclash: finalBattle,
          voteCounts: {
            track1: 5,
          },
          winnerTrack: finalBattle.winnerTrack,
          isTie: false,
        })
      );

      expect(
        io.room.emit
      ).toHaveBeenNthCalledWith(
        2,
        "lounge.queue.update",
        expect.objectContaining({
          loungeId: "lounge123",
          reason: "soundclash_winner",
          queue: [],
        })
      );
    });

    it("emits a tie result when there is no unique winner", async () => {
      const io = createIO();
      const battle = createBattle();
      const lounge = createLounge();
      const { query } = createFinalBattle();

      Soundclash.findById
        .mockResolvedValueOnce(battle)
        .mockReturnValueOnce(query);

      Soundclash.findOneAndUpdate.mockResolvedValue(battle);

      SoundclashVote.aggregate.mockResolvedValue([
        { _id: "track1", votes: 2 },
        { _id: "track2", votes: 2 },
      ]);

      Lounge.findOneAndUpdate.mockResolvedValue(lounge);

      Soundclash.updateOne.mockResolvedValue({
        modifiedCount: 1,
      });

      await finishSoundclash(validId, io);

      expect(io.to).toHaveBeenCalledWith(
        "lounge:lounge123"
      );

      expect(
        io.room.emit
      ).toHaveBeenCalledWith(
        "soundclash.completed",
        expect.objectContaining({
          isTie: true,
          voteCounts: {
            track1: 2,
            track2: 2,
          },
        })
      );
    });

    it("does not emit events when Socket.IO is not provided", async () => {
      await prepareSuccessfulCompletion();

      expect(
        Soundclash.updateOne
      ).toHaveBeenCalled();

    });
  });

  describe("recoverExpiredSoundclashes", () => {
    it("processes every pending battle", async () => {
      const pendingBattles = [
        { _id: validId },
        { _id: "507f1f77bcf86cd799439012" },
      ];

      const select = vi.fn().mockResolvedValue(
        pendingBattles
      );

      Soundclash.find.mockReturnValue({ select });

      await recoverExpiredSoundclashes();

      expect(
        Soundclash.find
      ).toHaveBeenCalledWith({
        $or: [
          {
            status: "completing",
          },
          {
            status: "active",
            endsAt: {
              $lte: expect.any(Date),
            },
          },
        ],
      });

      expect(select).toHaveBeenCalledWith("_id");
    });

    it("handles an empty pending battle list", async () => {
      const select = vi.fn().mockResolvedValue([]);

      Soundclash.find.mockReturnValue({ select });

      await expect(
        recoverExpiredSoundclashes()
      ).resolves.toBeUndefined();

      expect(select).toHaveBeenCalledWith("_id");
    });

    it("continues recovery when a pending battle fails", async () => {
      const errorSpy = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});

      const pendingBattles = [
        { _id: validId },
        { _id: "507f1f77bcf86cd799439012" },
      ];

      const select = vi.fn().mockResolvedValue(
        pendingBattles
      );

      Soundclash.find.mockReturnValue({ select });

      const firstBattle = createBattle();

      const secondBattle = createBattle({
        _id: "507f1f77bcf86cd799439012",
        status: "completing",
      });

      Soundclash.findById
        .mockResolvedValueOnce(firstBattle)
        .mockResolvedValueOnce(secondBattle);

      Soundclash.findOneAndUpdate.mockResolvedValue(
        firstBattle
      );

      SoundclashVote.aggregate.mockResolvedValue([]);

      Lounge.findOneAndUpdate
        .mockResolvedValueOnce(null);

      await recoverExpiredSoundclashes();

      expect(errorSpy).toHaveBeenCalledWith(
        "Soundclash recovery error:",
        validId,
        "Active lounge not found while finishing Soundclash."
      );

      errorSpy.mockRestore();
    });
  });
});
