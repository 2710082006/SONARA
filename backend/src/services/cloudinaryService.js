
import cloudinary from "../config/cloudinary.js";

function uploadBuffer(buffer, options) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      options,
      (error, result) => {
        if (error) {
          console.error("CLOUDINARY UPLOAD ERROR:", {
            message: error.message,
            http_code: error.http_code,
            name: error.name,
              response: error.response?.body,
    headers: error.response?.headers,
          });

          return reject(error);
        }

        resolve(result);
      }
    );

    stream.end(buffer);
  });
}

function uploadAudioInChunks(buffer) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_chunked_stream(
      {
        resource_type: "video",
        folder: "sonara/tracks/audio",
        chunk_size: 6 * 1024 * 1024,
      },
      (error, result) => {
        if (error) {
          console.error("CLOUDINARY AUDIO UPLOAD ERROR:", {
            message: error.message,
            http_code: error.http_code,
            name: error.name,
          });

          return reject(error);
        }

        resolve(result);
      }
    );

    stream.end(buffer);
  });
}

export async function uploadTrackAudio(buffer) {
  return uploadAudioInChunks(buffer);
}

export async function uploadTrackCover(buffer) {
  return uploadBuffer(buffer, {
    resource_type: "image",
    folder: "sonara/tracks/covers",
  });
}

export async function deleteCloudinaryAsset(publicId, resourceType) {
  if (!publicId) return;

  return cloudinary.uploader.destroy(publicId, {
    resource_type: resourceType,
  });
}
