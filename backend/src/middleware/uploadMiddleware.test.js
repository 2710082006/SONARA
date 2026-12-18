
import { describe, it, expect } from "vitest";
import express from "express";
import request from "supertest";
import { uploadTrackFiles } from "./uploadMiddleware.js";

function createApp() {
  const app = express();

  app.post("/upload", uploadTrackFiles, (req, res) => {
    return res.status(200).json({
      success: true,
      audioCount: req.files?.audio?.length || 0,
      coverCount: req.files?.cover?.length || 0,
    });
  });

  return app;
}

const validAudioTypes = [
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/ogg",
  "audio/mp4",
  "audio/aac",
  "audio/flac",
  "audio/x-wav",
];

const validImageTypes = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

describe("uploadTrackFiles middleware", () => {
  it("should call next when no files are uploaded", async () => {
    const app = createApp();

    const response = await request(app)
      .post("/upload")
      .expect(200);

    expect(response.body.success).toBe(true);
    expect(response.body.audioCount).toBe(0);
    expect(response.body.coverCount).toBe(0);
  });

  it.each(validAudioTypes)(
    "should accept valid audio MIME type: %s",
    async (mimeType) => {
      const app = createApp();

      const response = await request(app)
        .post("/upload")
        .attach("audio", Buffer.from("audio-data"), {
          filename: "track.mp3",
          contentType: mimeType,
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.audioCount).toBe(1);
    }
  );

  it.each(validImageTypes)(
    "should accept valid cover MIME type: %s",
    async (mimeType) => {
      const app = createApp();

      const response = await request(app)
        .post("/upload")
        .attach("cover", Buffer.from("image-data"), {
          filename: "cover.png",
          contentType: mimeType,
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.coverCount).toBe(1);
    }
  );

  it("should accept audio and cover together", async () => {
    const app = createApp();

    const response = await request(app)
      .post("/upload")
      .attach("audio", Buffer.from("audio-data"), {
        filename: "track.mp3",
        contentType: "audio/mpeg",
      })
      .attach("cover", Buffer.from("image-data"), {
        filename: "cover.png",
        contentType: "image/png",
      })
      .expect(200);

    expect(response.body.audioCount).toBe(1);
    expect(response.body.coverCount).toBe(1);
  });

  it("should reject unsupported audio MIME type", async () => {
    const app = createApp();

    const response = await request(app)
      .post("/upload")
      .attach("audio", Buffer.from("data"), {
        filename: "track.txt",
        contentType: "text/plain",
      })
      .expect(400);

    expect(response.body).toEqual({
      success: false,
      message: "Unsupported audio or image file type.",
    });
  });

  it("should reject unsupported cover MIME type", async () => {
    const app = createApp();

    const response = await request(app)
      .post("/upload")
      .attach("cover", Buffer.from("data"), {
        filename: "cover.gif",
        contentType: "image/gif",
      })
      .expect(400);

    expect(response.body.message).toBe(
      "Unsupported audio or image file type."
    );
  });

  it("should reject image MIME type in audio field", async () => {
    const app = createApp();

    const response = await request(app)
      .post("/upload")
      .attach("audio", Buffer.from("data"), {
        filename: "image.png",
        contentType: "image/png",
      })
      .expect(400);

    expect(response.body.success).toBe(false);
  });

  it("should reject audio MIME type in cover field", async () => {
    const app = createApp();

    const response = await request(app)
      .post("/upload")
      .attach("cover", Buffer.from("data"), {
        filename: "track.mp3",
        contentType: "audio/mpeg",
      })
      .expect(400);

    expect(response.body.success).toBe(false);
  });

  it("should return 400 for unexpected file field", async () => {
    const app = createApp();

    const response = await request(app)
      .post("/upload")
      .attach("document", Buffer.from("data"), {
        filename: "document.pdf",
        contentType: "application/pdf",
      })
      .expect(400);

    expect(response.body.success).toBe(false);
expect(response.body.message).toBe("Unexpected file field");
});

  it("should return 400 when more than one audio file is uploaded", async () => {
    const app = createApp();

    const response = await request(app)
      .post("/upload")
      .attach("audio", Buffer.from("audio-1"), {
        filename: "track1.mp3",
        contentType: "audio/mpeg",
      })
      .attach("audio", Buffer.from("audio-2"), {
        filename: "track2.mp3",
        contentType: "audio/mpeg",
      })
      .expect(400);

    expect(response.body.success).toBe(false);
expect(response.body.message).toBe("Unexpected file field");
});

  it("should return 400 when more than one cover file is uploaded", async () => {
    const app = createApp();

    const response = await request(app)
      .post("/upload")
      .attach("cover", Buffer.from("image-1"), {
        filename: "cover1.png",
        contentType: "image/png",
      })
      .attach("cover", Buffer.from("image-2"), {
        filename: "cover2.png",
        contentType: "image/png",
      })
      .expect(400);

    expect(response.body.success).toBe(false);
expect(response.body.message).toBe("Unexpected file field");
});

  it("should return 413 when file exceeds 50 MB", async () => {
    const app = createApp();

    const oversizedFile = Buffer.alloc(
      50 * 1024 * 1024 + 1
    );

    const response = await request(app)
      .post("/upload")
      .attach("audio", oversizedFile, {
        filename: "large-track.mp3",
        contentType: "audio/mpeg",
      })
      .expect(413);

    expect(response.body).toEqual({
      success: false,
      message: "File size cannot exceed 50 MB.",
    });
  });
});
