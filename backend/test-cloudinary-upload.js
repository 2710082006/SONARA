
import "dotenv/config";
import { v2 as cloudinary } from "cloudinary";
import fs from "node:fs";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  timeout: 120000,
});

const filePath = process.argv[2];

if (!filePath || !fs.existsSync(filePath)) {
  console.log("Please provide a valid audio file path.");
  process.exit(1);
}

try {
  console.log("Starting direct Cloudinary upload...");
  console.log("File size:", (fs.statSync(filePath).size / 1024 / 1024).toFixed(2), "MB");

  const start = Date.now();

  const result = await cloudinary.uploader.upload(filePath, {
    resource_type: "video",
    folder: "sonara/debug",
    timeout: 120000,
  });

  console.log("UPLOAD SUCCESS:", {
    publicId: result.public_id,
    duration: `${((Date.now() - start) / 1000).toFixed(2)} seconds`,
  });

  await cloudinary.uploader.destroy(result.public_id, {
    resource_type: "video",
  });

  console.log("Test file cleaned up.");
} catch (error) {
  console.log("DIRECT UPLOAD FAILED:", {
    message: error.message,
    http_code: error.http_code,
    name: error.name,
  });
}
