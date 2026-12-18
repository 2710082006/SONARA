import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

const currentFile = fileURLToPath(import.meta.url);
const currentDir = path.dirname(currentFile);

// gemini.js -> config -> src -> backend -> .env
dotenv.config({
  path: path.resolve(currentDir, "../../.env"),
});

let geminiClient;

export function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();

  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not loading from backend/.env");
  }

  if (!geminiClient) {
    geminiClient = new GoogleGenAI({ apiKey });
  }

  return geminiClient;
}

export const GEMINI_MODEL =
  process.env.GEMINI_MODEL || "gemini-flash-latest";