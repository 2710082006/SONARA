import mongoose from "mongoose";
import Lounge from "../models/Lounge.js";

import {
  retrieveRelevantTracks,
} from "../services/ragRetrievalService.js";

import {
  generateDJAssistantResponse,
} from "../services/geminiAssistantService.js";

const TRACK_FIELDS =
  "title artist genre bpm camelotKey energy valence";

function formatTrack(track) {
  if (!track) return null;

  return {
    id: String(track._id),
    title: track.title,
    artist: track.artist,
    genre: track.genre,
    bpm: track.bpm,
    camelotKey: track.camelotKey,
    energy: track.energy,
    valence: track.valence,
  };
}

export async function askLoungeAssistant(req, res) {
  try {
    const { loungeId } = req.params;
    const question =
      typeof req.body.question === "string"
        ? req.body.question.trim()
        : "";

    if (!mongoose.Types.ObjectId.isValid(loungeId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid lounge ID.",
      });
    }

    if (!question || question.length > 1000) {
      return res.status(400).json({
        success: false,
        message: "Question must contain 1–1000 characters.",
      });
    }
const rawHistory = Array.isArray(req.body.history)
  ? req.body.history
  : [];

const conversationHistory = rawHistory
  .filter(
    (message) =>
      ["user", "assistant"].includes(message?.role) &&
      typeof message?.text === "string"
  )
  .slice(-8)
  .map((message) => ({
    role: message.role,
    text: message.text.slice(0, 2000),
  }));
    const lounge = await Lounge.findById(loungeId)
      .populate("currentTrack", TRACK_FIELDS)
      .populate("queue", TRACK_FIELDS);

    if (!lounge) {
      return res.status(404).json({
        success: false,
        message: "Lounge not found.",
      });
    }

    if (lounge.status !== "active") {
      return res.status(409).json({
        success: false,
        message: "This lounge has ended.",
      });
    }

    const userId = req.user.id;

    const isMember = lounge.participants.some(
      (participant) =>
        participant.userId.toString() === userId.toString()
    );

    if (!isMember) {
      return res.status(403).json({
        success: false,
        message: "Join this lounge to use the AI DJ Assistant.",
      });
    }

    // Retrieve relevant tracks from the SONARA library.
    const retrievedTracks = await retrieveRelevantTracks(
      question,
      6
    );

    const context = {
      lounge: {
        name: lounge.name,
        status: lounge.status,
        currentTrack: formatTrack(lounge.currentTrack),
        queue: lounge.queue
          .slice(0, 10)
          .map(formatTrack),
      },

      relevantTracks: retrievedTracks.map(formatTrack),
    };

    const answer = await generateDJAssistantResponse({
      question,
      context,
        conversationHistory,
    });

    return res.status(200).json({
      success: true,
      answer,
      sources: {
        currentTrack: context.lounge.currentTrack,
        queue: context.lounge.queue,
        relevantTracks: context.relevantTracks,
      },
    });
  } catch (error) {
    console.error("AI DJ Assistant Error:", error);

    return res.status(500).json({
      success: false,
      message: "AI DJ Assistant could not process your question.",
    });
  }
}