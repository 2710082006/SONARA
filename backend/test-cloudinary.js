
import "dotenv/config";
import fs from "node:fs";
import { v2 as cloudinary } from "cloudinary";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  timeout: 300000,
});

const filePath = "C:/Users/lenovo/sonara/test.mp3";

if (!fs.existsSync(filePath)) {
  console.log("File not found:", filePath);
  process.exit(1);
}

const start = Date.now();

try {
  console.log("Starting direct Cloudinary upload...");

  const result = await cloudinary.uploader.upload(filePath, {
    resource_type: "video",
    folder: "sonara/tracks/audio",
    timeout: 300000,
  });

  console.log("UPLOAD SUCCESS:", {
    publicId: result.public_id,
    bytes: result.bytes,
    duration: `${(Date.now() - start) / 1000}s`,
  });
} catch (error) {
  console.log("UPLOAD FAILED:", {
    message: error.message,
    http_code: error.http_code,
    name: error.name,
    duration: `${(Date.now() - start) / 1000}s`,
  });
}
