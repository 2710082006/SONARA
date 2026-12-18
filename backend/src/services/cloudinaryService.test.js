
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const { uploadStreamMock, uploadChunkedStreamMock, destroyMock } = vi.hoisted(
  () => ({
    uploadStreamMock: vi.fn(),
    uploadChunkedStreamMock: vi.fn(),
    destroyMock: vi.fn(),
  })
);

vi.mock("../config/cloudinary.js", () => ({
  default: {
    uploader: {
      upload_stream: uploadStreamMock,
      upload_chunked_stream: uploadChunkedStreamMock,
      destroy: destroyMock,
    },
  },
}));

import {
  uploadTrackAudio,
  uploadTrackCover,
  deleteCloudinaryAsset,
} from "./cloudinaryService.js";

describe("Cloudinary Service", () => {
  let consoleErrorSpy;

  beforeEach(() => {
    vi.clearAllMocks();

    consoleErrorSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  describe("uploadTrackAudio", () => {
    it("uploads audio successfully in chunks", async () => {
      const buffer = Buffer.from("audio data");
      const result = {
        public_id: "sonara/tracks/audio/test",
        secure_url: "https://example.com/audio.mp3",
      };

      uploadChunkedStreamMock.mockImplementation((options, callback) => {
        callback(null, result);
        return {
          end: vi.fn(),
        };
      });

      await expect(uploadTrackAudio(buffer)).resolves.toEqual(result);

      expect(uploadChunkedStreamMock).toHaveBeenCalledWith(
        {
          resource_type: "video",
          folder: "sonara/tracks/audio",
          chunk_size: 6 * 1024 * 1024,
        },
        expect.any(Function)
      );
    });

    it("rejects when audio upload fails", async () => {
      const buffer = Buffer.from("audio data");
      const error = new Error("Audio upload failed");

      uploadChunkedStreamMock.mockImplementation((options, callback) => {
        callback(error, null);
        return {
          end: vi.fn(),
        };
      });

      await expect(uploadTrackAudio(buffer)).rejects.toThrow(
        "Audio upload failed"
      );

      expect(consoleErrorSpy).toHaveBeenCalledWith(
        "CLOUDINARY AUDIO UPLOAD ERROR:",
        expect.objectContaining({
          message: "Audio upload failed",
        })
      );
    });
  });

  describe("uploadTrackCover", () => {
    it("uploads track cover successfully", async () => {
      const buffer = Buffer.from("image data");
      const result = {
        public_id: "sonara/tracks/covers/test",
        secure_url: "https://example.com/cover.jpg",
      };

      uploadStreamMock.mockImplementation((options, callback) => {
        callback(null, result);
        return {
          end: vi.fn(),
        };
      });

      await expect(uploadTrackCover(buffer)).resolves.toEqual(result);

      expect(uploadStreamMock).toHaveBeenCalledWith(
        {
          resource_type: "image",
          folder: "sonara/tracks/covers",
        },
        expect.any(Function)
      );
    });

    it("rejects when cover upload fails", async () => {
      const buffer = Buffer.from("image data");
      const error = new Error("Cover upload failed");

      uploadStreamMock.mockImplementation((options, callback) => {
        callback(error, null);
        return {
          end: vi.fn(),
        };
      });

      await expect(uploadTrackCover(buffer)).rejects.toThrow(
        "Cover upload failed"
      );

      expect(consoleErrorSpy).toHaveBeenCalledWith(
        "CLOUDINARY UPLOAD ERROR:",
        expect.objectContaining({
          message: "Cover upload failed",
        })
      );
    });
  });

  describe("deleteCloudinaryAsset", () => {
    it("deletes Cloudinary asset successfully", async () => {
      const result = {
        result: "ok",
      };

      destroyMock.mockResolvedValue(result);

      await expect(
        deleteCloudinaryAsset("track-cover-123", "image")
      ).resolves.toEqual(result);

      expect(destroyMock).toHaveBeenCalledWith("track-cover-123", {
        resource_type: "image",
      });
    });

    it("does not call Cloudinary when publicId is missing", async () => {
      await expect(
        deleteCloudinaryAsset(null, "image")
      ).resolves.toBeUndefined();

      await expect(
        deleteCloudinaryAsset("", "image")
      ).resolves.toBeUndefined();

      expect(destroyMock).not.toHaveBeenCalled();
    });

    it("propagates Cloudinary deletion errors", async () => {
      const error = new Error("Asset deletion failed");

      destroyMock.mockRejectedValue(error);

      await expect(
        deleteCloudinaryAsset("track-cover-123", "image")
      ).rejects.toThrow("Asset deletion failed");
    });
  });
});
