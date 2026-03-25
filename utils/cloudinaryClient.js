import { v2 as cloudinary } from "cloudinary";

function configureIfPossible() {
  const cloud_name = process.env.CLOUDINARY_NAME;
  const api_key = process.env.CLOUDINARY_APIKEY;
  const api_secret = process.env.CLOUDINARY_APIKEYSECRET;
  if (!cloud_name || !api_key || !api_secret) return false;
  cloudinary.config({ cloud_name, api_key, api_secret });
  return true;
}

export function isCloudinaryConfigured() {
  return !!(
    process.env.CLOUDINARY_NAME &&
    process.env.CLOUDINARY_APIKEY &&
    process.env.CLOUDINARY_APIKEYSECRET
  );
}

/**
 * @param {Buffer} buffer
 * @returns {Promise<{ secure_url: string, public_id: string }>}
 */
export async function uploadProductImageBuffer(buffer) {
  if (!isCloudinaryConfigured()) {
    throw new Error("Cloudinary is not configured (set CLOUDINARY_NAME, CLOUDINARY_APIKEY, CLOUDINARY_APIKEYSECRET)");
  }
  configureIfPossible();
  const folder = process.env.CLOUDINARY_FOLDER || "waterapp/products";

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder, resource_type: "image" },
      (err, result) => {
        if (err) reject(err);
        else if (!result?.secure_url || !result?.public_id) {
          reject(new Error("Cloudinary upload returned no URL"));
        } else {
          resolve({ secure_url: result.secure_url, public_id: result.public_id });
        }
      }
    );
    stream.end(buffer);
  });
}

export async function destroyCloudinaryImage(publicId) {
  if (!publicId || !isCloudinaryConfigured()) return;
  configureIfPossible();
  try {
    await cloudinary.uploader.destroy(String(publicId));
  } catch {
    /* ignore */
  }
}
