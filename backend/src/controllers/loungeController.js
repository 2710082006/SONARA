
import mongoose from "mongoose";
import Lounge from "../models/Lounge.js";
import Track from "../models/Track.js";
import QueueVote from "../models/QueueVote.js";
import LoungeMessage from "../models/LoungeMessage.js";
function emitQueueUpdate(req, lounge, reason = "queue_updated") {
  const io = req.app.get("io");

  if (!io) return;

  io.to(`lounge:${lounge._id}`).emit("lounge.queue.update", {
    loungeId: String(lounge._id),
    currentTrack: lounge.currentTrack || null,
    queue: lounge.queue || [],
    reason,
    updatedAt: new Date().toISOString(),
  });
}

// Helper: check whether the user is a lounge participant
function isParticipant(lounge, userId) {
  return lounge.participants.some(
    (participant) => participant.userId.toString() === userId
  );
}

// Helper: check participant role

function hasRole(lounge, userId, roles) {
  const participant = lounge.participants.find(
    (item) => String(item.userId) === String(userId)
  );

  return Boolean(
    participant && roles.includes(participant.role)
  );
}


// 1. CREATE LOUNGE
export async function createLounge(req, res) {
  try {
    const name =
      typeof req.body.name === "string" ? req.body.name.trim() : "";

    if (name.length < 3 || name.length > 60) {
      return res.status(400).json({
        success: false,
        message: "Lounge name must be between 3 and 60 characters.",
      });
    }

    const lounge = await Lounge.create({
      name,
      hostId: req.user.id,
      participants: [{ userId: req.user.id, role: "Host" }],
      status: "active",
      queue: [],
    });

    return res.status(201).json({
      success: true,
      message: "Lounge created successfully.",
      lounge,
    });
  } catch (error) {
    console.error("Create lounge error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Could not create lounge.",
    });
  }
}

// 2. JOIN LOUNGE USING INVITE CODE
export async function joinLounge(req, res) {
  try {
    const inviteCode =
      typeof req.body.inviteCode === "string"
        ? req.body.inviteCode.trim().toUpperCase()
        : "";

    if (!inviteCode) {
      return res.status(400).json({
        success: false,
        message: "Invite code is required.",
      });
    }

    const lounge = await Lounge.findOne({
      inviteCode,
      status: "active",
    });

    if (!lounge) {
      return res.status(404).json({
        success: false,
        message: "Active lounge not found.",
      });
    }

    if (isParticipant(lounge, req.user.id)) {
      return res.status(200).json({
        success: true,
        message: "You have already joined this lounge.",
        lounge,
      });
    }

    lounge.participants.push({
      userId: req.user.id,
      role: "Listener",
    });

    await lounge.save();

    return res.status(200).json({
      success: true,
      message: "Joined lounge successfully.",
      lounge,
    });
  } catch (error) {
    console.error("Join lounge error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Could not join lounge.",
    });
  }
}

// 3. GET LOUNGE DETAILS AND PARTICIPANTS
export async function getLoungeById(req, res) {
  try {
    if (!mongoose.isValidObjectId(req.params.loungeId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid lounge ID.",
      });
    }

    const lounge = await Lounge.findById(req.params.loungeId)
      .populate("currentTrack")
      .populate("queue")
      .populate("participants.userId", "username");

    if (!lounge) {
      return res.status(404).json({
        success: false,
        message: "Lounge not found.",
      });
    }

    if (!isParticipant(lounge, req.user.id)) {
      return res.status(403).json({
        success: false,
        message: "Join this lounge to view its details.",
      });
    }

    return res.status(200).json({
      success: true,
      lounge,
    });
  } catch (error) {
    console.error("Get lounge error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Could not retrieve lounge.",
    });
  }
}

// 4. GET QUEUE
export async function getLoungeQueue(req, res) {
  try {
    if (!mongoose.isValidObjectId(req.params.loungeId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid lounge ID.",
      });
    }

    const lounge = await Lounge.findById(req.params.loungeId)
      .populate("currentTrack")
      .populate("queue");

    if (!lounge) {
      return res.status(404).json({
        success: false,
        message: "Lounge not found.",
      });
    }

    if (!isParticipant(lounge, req.user.id)) {
      return res.status(403).json({
        success: false,
        message: "Join this lounge to view its queue.",
      });
    }

    return res.status(200).json({
      success: true,
      loungeId: lounge._id,
      currentTrack: lounge.currentTrack,
      queue: lounge.queue,
    });
  } catch (error) {
    console.error("Get queue error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Could not retrieve queue.",
    });
  }
}

// 5. ADD TRACK TO QUEUE
export async function addTrackToQueue(req, res) {
  try {
    const { loungeId } = req.params;
    const { trackId } = req.body;

    if (!mongoose.isValidObjectId(loungeId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid lounge ID.",
      });
    }

    if (
      typeof trackId !== "string" ||
      !mongoose.isValidObjectId(trackId)
    ) {
      return res.status(400).json({
        success: false,
        message: "A valid trackId is required.",
      });
    }

    const lounge = await Lounge.findById(loungeId);

    if (!lounge || lounge.status !== "active") {
      return res.status(404).json({
        success: false,
        message: "Active lounge not found.",
      });
    }

    if (!isParticipant(lounge, req.user.id)) {
      return res.status(403).json({
        success: false,
        message: "Join this lounge before adding tracks.",
      });
    }

    const trackExists = await Track.exists({ _id: trackId });

    if (!trackExists) {
      return res.status(404).json({
        success: false,
        message: "Track not found.",
      });
    }

    lounge.queue.push(trackId);
    await lounge.save();
    await lounge.populate("queue");
await lounge.populate("currentTrack");
emitQueueUpdate(req, lounge);
    return res.status(200).json({
      success: true,
      message: "Track added to queue.",
      queue: lounge.queue,
    });
  } catch (error) {
    console.error("Add track error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Could not add track to queue.",
    });
  }
}

// 6. REMOVE TRACK FROM QUEUE
// Host or Co-DJ can remove a queued track.
export async function removeTrackFromQueue(req, res) {
  try {
    const { loungeId, trackId } = req.params;

    if (
      !mongoose.isValidObjectId(loungeId) ||
      !mongoose.isValidObjectId(trackId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid lounge ID or track ID.",
      });
    }

    const lounge = await Lounge.findById(loungeId);

    if (!lounge || lounge.status !== "active") {
      return res.status(404).json({
        success: false,
        message: "Active lounge not found.",
      });
    }

    if (!hasRole(lounge, req.user.id, ["Host", "Co-DJ"])) {
      return res.status(403).json({
        success: false,
        message: "Only the host or a Co-DJ can remove tracks.",
      });
    }

    const index = lounge.queue.findIndex(
      (id) => id.toString() === trackId
    );

    if (index === -1) {
      return res.status(404).json({
        success: false,
        message: "Track not found in the queue.",
      });
    }

    lounge.queue.splice(index, 1);
    await lounge.save();
    await lounge.populate("queue");
await lounge.populate("currentTrack");
emitQueueUpdate(req, lounge);
    return res.status(200).json({
      success: true,
      message: "Track removed from queue.",
      queue: lounge.queue,
    });
  } catch (error) {
    console.error("Remove track error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Could not remove track.",
    });
  }
}

// 7. PLAY NEXT TRACK
// Host only
export async function playNextTrack(req, res) {
  try {
    if (!mongoose.isValidObjectId(req.params.loungeId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid lounge ID.",
      });
    }

    const lounge = await Lounge.findById(req.params.loungeId);

    if (!lounge || lounge.status !== "active") {
      return res.status(404).json({
        success: false,
        message: "Active lounge not found.",
      });
    }

    if (lounge.hostId.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: "Only the host can play the next track.",
      });
    }

    if (lounge.queue.length === 0) {
      return res.status(400).json({
        success: false,
        message: "The queue is empty.",
      });
    }

    lounge.currentTrack = lounge.queue.shift();
    await lounge.save();

    await lounge.populate("currentTrack");
    await lounge.populate("queue");
emitQueueUpdate(req, lounge);
    return res.status(200).json({
      success: true,
      message: "Next track is now playing.",
      currentTrack: lounge.currentTrack,
      queue: lounge.queue,
    });
  } catch (error) {
    console.error("Play next track error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Could not play the next track.",
    });
  }
}

// 8. END LOUNGE
// Host only
export async function endLounge(req, res) {
  try {
    if (!mongoose.isValidObjectId(req.params.loungeId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid lounge ID.",
      });
    }

    const lounge = await Lounge.findById(req.params.loungeId);

    if (!lounge) {
      return res.status(404).json({
        success: false,
        message: "Lounge not found.",
      });
    }

    if (lounge.hostId.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: "Only the host can end the lounge.",
      });
    }

    if (lounge.status === "ended") {
      return res.status(200).json({
        success: true,
        message: "Lounge has already ended.",
        lounge,
      });
    }

    lounge.status = "ended";
    await lounge.save();
const io = req.app.get("io");

if (io) {
  io.to(`lounge:${lounge._id}`).emit("lounge.ended", {
    loungeId: String(lounge._id),
    status: "ended",
    endedAt: new Date().toISOString(),
  });
}

    return res.status(200).json({
      success: true,
      message: "Lounge ended successfully.",
      lounge,
    });
  } catch (error) {
    console.error("End lounge error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Could not end lounge.",
    });
  }
}


// 1. VOTE FOR A QUEUED TRACK
export async function voteForTrack(req, res) {
  try {
    const { loungeId } = req.params;
    const { trackId } = req.body;

    if (
      !mongoose.isValidObjectId(loungeId) ||
      typeof trackId !== "string" ||
      !mongoose.isValidObjectId(trackId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid loungeId and trackId are required.",
      });
    }

    const lounge = await Lounge.findById(loungeId);

    if (!lounge || lounge.status !== "active") {
      return res.status(404).json({
        success: false,
        message: "Active lounge not found.",
      });
    }

    if (!isParticipant(lounge, req.user.id)) {
      return res.status(403).json({
        success: false,
        message: "Join this lounge before voting.",
      });
    }

    const isQueued = lounge.queue.some(
      (id) => id.toString() === trackId
    );

    if (!isQueued) {
      return res.status(400).json({
        success: false,
        message: "You can only vote for a track in the queue.",
      });
    }

    try {
      await QueueVote.create({
        loungeId,
        trackId,
        userId: req.user.id,
      });
    } catch (error) {
      if (error.code === 11000) {
        return res.status(409).json({
          success: false,
          message: "You have already voted for this track.",
        });
      }
      throw error;
    }
const io = req.app.get("io");

if (io) {
  const votes = await QueueVote.aggregate([
    {
      $match: {
        loungeId: lounge._id,
      },
    },
    {
      $group: {
        _id: "$trackId",
        count: { $sum: 1 },
      },
    },
  ]);

  io.to(`lounge:${lounge._id}`).emit("lounge.votes.update", {
    loungeId: String(lounge._id),
    voteCounts: Object.fromEntries(
      votes.map((vote) => [String(vote._id), vote.count])
    ),
  });
}
    return res.status(201).json({
      success: true,
      message: "Vote recorded successfully.",
    });
  } catch (error) {
    console.error("Vote for track error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Could not record vote.",
    });
  }
}

// 2. REMOVE YOUR VOTE
export async function removeVote(req, res) {
  try {
    const { loungeId, trackId } = req.params;

    if (
      !mongoose.isValidObjectId(loungeId) ||
      !mongoose.isValidObjectId(trackId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid loungeId or trackId.",
      });
    }

    const lounge = await Lounge.findById(loungeId);

    if (!lounge || !isParticipant(lounge, req.user.id)) {
      return res.status(404).json({
        success: false,
        message: "Lounge not found or you are not a participant.",
      });
    }

    const result = await QueueVote.deleteOne({
      loungeId,
      trackId,
      userId: req.user.id,
    });

    if (result.deletedCount === 0) {
      return res.status(404).json({
        success: false,
        message: "Your vote was not found.",
      });
    }
const io = req.app.get("io");

if (io) {
  const votes = await QueueVote.aggregate([
    {
      $match: {
        loungeId: lounge._id,
      },
    },
    {
      $group: {
        _id: "$trackId",
        count: { $sum: 1 },
      },
    },
  ]);

  const voteCounts = Object.fromEntries(
    votes.map((vote) => [
      String(vote._id),
      vote.count,
    ])
  );

  io.to(`lounge:${lounge._id}`).emit("lounge.votes.update", {
    loungeId: String(lounge._id),
    voteCounts,
  });
}

    return res.status(200).json({
      success: true,
      message: "Your vote has been removed.",
    });
  } catch (error) {
    console.error("Remove vote error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Could not remove vote.",
    });
  }
}

// 3. GET VOTE COUNTS FOR THE QUEUE

export async function getQueueVotes(req, res) {
  try {
    const { loungeId } = req.params;

    if (!mongoose.isValidObjectId(loungeId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid lounge ID.",
      });
    }

    const lounge = await Lounge.findById(loungeId);

    if (!lounge) {
      return res.status(404).json({
        success: false,
        message: "Lounge not found.",
      });
    }

    if (!isParticipant(lounge, req.user.id)) {
      return res.status(403).json({
        success: false,
        message: "Join this lounge to view votes.",
      });
    }

    const votes = await QueueVote.aggregate([
      { $match: { loungeId: lounge._id } },
      {
        $group: {
          _id: "$trackId",
          voteCount: { $sum: 1 },
        },
      },
    ]);

    const voteCounts = Object.fromEntries(
      votes.map((vote) => [
        String(vote._id),
        vote.voteCount,
      ])
    );
console.log("Authenticated user:", String(req.user.id));
console.log(
  "My vote records:",
  await QueueVote.find({
    loungeId: lounge._id,
    userId: req.user.id,
  })
    .select("trackId userId -_id")
    .lean()
);
    const myVotes = await QueueVote.find({
      loungeId: lounge._id,
      userId: req.user.id,
    })
      .select("trackId -_id")
      .lean();

    const myVotedTrackIds = myVotes.map((vote) =>
      String(vote.trackId)
    );

    return res.status(200).json({
      success: true,
      voteCounts,
      myVotedTrackIds,
    });
  } catch (error) {
    console.error("Get queue votes error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Could not retrieve vote counts.",
    });
  }
}

// 4. REORDER QUEUE BY VOTE COUNT
// Host or Co-DJ only
export async function reorderQueueByVotes(req, res) {
  try {
    const { loungeId } = req.params;

    if (!mongoose.isValidObjectId(loungeId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid lounge ID.",
      });
    }

    const lounge = await Lounge.findById(loungeId);

    if (!lounge || lounge.status !== "active") {
      return res.status(404).json({
        success: false,
        message: "Active lounge not found.",
      });
    }

    if (!hasRole(lounge, req.user.id, ["Host", "Co-DJ"])) {
      return res.status(403).json({
        success: false,
        message: "Only the host or a Co-DJ can reorder the queue.",
      });
    }

    const voteResults = await QueueVote.aggregate([
      { $match: { loungeId: lounge._id } },
      {
        $group: {
          _id: "$trackId",
          voteCount: { $sum: 1 },
        },
      },
    ]);

    const voteCounts = new Map(
      voteResults.map((item) => [
        item._id.toString(),
        item.voteCount,
      ])
    );

    // Stable ordering: higher votes first, original order breaks ties.
    const originalQueue = lounge.queue.map((id, index) => ({
      id,
      originalIndex: index,
      votes: voteCounts.get(id.toString()) || 0,
    }));

    originalQueue.sort(
      (a, b) =>
        b.votes - a.votes ||
        a.originalIndex - b.originalIndex
    );

    lounge.queue = originalQueue.map((item) => item.id);
    await lounge.save();
    await lounge.populate("queue");
emitQueueUpdate(req, lounge, "vote_reorder");
    return res.status(200).json({
      success: true,
      message: "Queue reordered by votes.",
      queue: lounge.queue,
      voteCounts: Object.fromEntries(voteCounts),
    });
  } catch (error) {
    console.error("Reorder queue error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Could not reorder queue.",
    });
  }
}


export async function getLoungeMessages(req, res) {
  try {
    const { loungeId } = req.params;

    if (!mongoose.isValidObjectId(loungeId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid lounge ID.",
      });
    }

    const lounge = await Lounge.findById(loungeId).select(
      "participants status"
    );

    if (!lounge) {
      return res.status(404).json({
        success: false,
        message: "Lounge not found.",
      });
    }

    if (!isParticipant(lounge, req.user.id)) {
      return res.status(403).json({
        success: false,
        message: "Join this lounge to view its chat.",
      });
    }

    const requestedLimit = Number.parseInt(req.query.limit, 10);
    const limit = Number.isFinite(requestedLimit)
      ? Math.min(Math.max(requestedLimit, 1), 100)
      : 50;

    // Fetch newest first, then reverse to display chronologically.
    const messages = await LoungeMessage.find({ loungeId })
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();

    messages.reverse();

    return res.status(200).json({
      success: true,
      messages,
    });
  } catch (error) {
    console.error("Get lounge messages error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Could not retrieve lounge messages.",
    });
  }
}

export async function updateParticipantRole(req, res) {
  try {
    const { loungeId, participantId } = req.params;
    const { role } = req.body;

    if (
      !mongoose.isValidObjectId(loungeId) ||
      !mongoose.isValidObjectId(participantId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid lounge ID or participant ID.",
      });
    }

    if (!["Co-DJ", "Listener"].includes(role)) {
      return res.status(400).json({
        success: false,
        message: "Role must be Co-DJ or Listener.",
      });
    }

    const lounge = await Lounge.findById(loungeId);

    if (!lounge || lounge.status !== "active") {
      return res.status(404).json({
        success: false,
        message: "Active lounge not found.",
      });
    }

    // Only the actual lounge host can manage participant roles.
    if (String(lounge.hostId) !== String(req.user.id)) {
      return res.status(403).json({
        success: false,
        message: "Only the host can manage participant roles.",
      });
    }

    const participant = lounge.participants.find(
      (item) => String(item.userId) === String(participantId)
    );

    if (!participant) {
      return res.status(404).json({
        success: false,
        message: "Participant not found in this lounge.",
      });
    }

    // The host must always remain the host.
    if (String(participant.userId) === String(lounge.hostId)) {
      return res.status(400).json({
        success: false,
        message: "The host role cannot be changed.",
      });
    }

    participant.role = role;
    await lounge.save();

    const io = req.app.get("io");

    if (io) {
      io.to(`lounge:${lounge._id}`).emit(
        "lounge.participant.role.updated",
        {
          loungeId: String(lounge._id),
          participantId: String(participant.userId),
          role: participant.role,
        }
      );
    }

    return res.status(200).json({
      success: true,
      message: `Participant role updated to ${role}.`,
      participant: {
        userId: String(participant.userId),
        role: participant.role,
      },
    });
  } catch (error) {
    console.error("Update participant role error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Could not update participant role.",
    });
  }
}
