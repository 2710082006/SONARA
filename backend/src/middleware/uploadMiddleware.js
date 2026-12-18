
import multer from "multer";

const allowedMimeTypes = {
  audio: [
    "audio/mpeg",
    "audio/mp3",
    "audio/wav",
    "audio/ogg",
    "audio/mp4",
    "audio/aac",
    "audio/flac",
    "audio/x-wav",
  ],
  image: [
    "image/jpeg",
    "image/png",
    "image/webp",
  ],
};

const upload = multer({
  storage: multer.memoryStorage(),

  limits: {
    fileSize: 50 * 1024 * 1024,
    files: 2,
  },

  fileFilter: (req, file, callback) => {
    const validAudio =
      file.fieldname === "audio" &&
      allowedMimeTypes.audio.includes(file.mimetype);

    const validCover =
      file.fieldname === "cover" &&
      allowedMimeTypes.image.includes(file.mimetype);

    if (validAudio || validCover) {
      return callback(null, true);
    }

    callback(
      new Error("Unsupported audio or image file type.")
    );
  },
});

const multerUpload = upload.fields([
  { name: "audio", maxCount: 1 },
  { name: "cover", maxCount: 1 },
]);

export function uploadTrackFiles(req, res, next) {
  multerUpload(req, res, (error) => {
    if (!error) {
      return next();
    }

    if (error instanceof multer.MulterError) {
      const status = error.code === "LIMIT_FILE_SIZE" ? 413 : 400;

      return res.status(status).json({
        success: false,
        message:
          error.code === "LIMIT_FILE_SIZE"
            ? "File size cannot exceed 50 MB."
            : error.message,
      });
    }

    return res.status(400).json({
      success: false,
      message: error.message || "Invalid uploaded file.",
    });
  });
}
