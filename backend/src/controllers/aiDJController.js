import mongoose from "mongoose";
import Lounge from "../models/Lounge.js";
import { retrieveRelevantTracks } from "../services/ragRetrievalService.js";
import { generateDJAssistantResponse } from "../services/geminiAssistantService.js";

export async function askLoungeAssistant(req, res) {
  try {
    const { loungeId } = req.params;
    const { question } = req.body;
    const userId = req.user?.id;

    // Validate lounge ID
    if (!mongoose.Types.ObjectId.isValid(loungeId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid lounge ID.",
      });
    }

    // Validate question
    if (
      typeof question !== "string" ||
      !question.trim() ||
      question.trim().length > 1000
    ) {
      return res.status(400).json({
        success: false,
        message: "Question must contain 1–1000 characters.",
      });
    }

    // Find active lounge and retrieve its track references
    const lounge = await Lounge.findOne({
      _id: loungeId,
      status: "active",
    })
      .populate("currentTrack", "title artist genre bpm camelotKey energy valence")
      .populate("queue", "title artist genre bpm camelotKey energy valence");

    if (!lounge) {
      return res.status(404).json({
        success: false,
        message: "Active lounge not found.",
      });
    }

    // Verify lounge membership
    const isMember = lounge.participants.some(
      (participant) => participant.userId.toString() === String(userId)
    );

    if (!isMember) {
      return res.status(403).json({
        success: false,
        message: "You must join this lounge to use its AI assistant.",
      });
    }

    // Retrieve relevant tracks from the library
    const relevantTracks = await retrieveRelevantTracks(question.trim());

    // Prepare grounded context
    const formatTrack = (track) => {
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
    };

    const context = {
      lounge: {
        name: lounge.name,
        status: lounge.status,
        currentTrack: formatTrack(lounge.currentTrack),
        queue: lounge.queue.map(formatTrack),
      },
      retrievedLibraryTracks: relevantTracks.map(formatTrack),
    };

    // Generate AI response
    const answer = await generateDJAssistantResponse({
      question: question.trim(),
      context,
    });

    return res.status(200).json({
      success: true,
      answer,
      context: {
        currentTrack: context.lounge.currentTrack,
        queueCount: context.lounge.queue.length,
        retrievedTrackCount: context.retrievedLibraryTracks.length,
      },
    });
  } catch (error) {
    console.error("AI DJ Assistant Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to generate an AI response right now.",
    });
  }
}