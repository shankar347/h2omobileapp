/** Return usable image URL (Cloudinary https or joined with API_PUBLIC_URL for /uploads). */
export function fullImageUrl(imagePath) {
  if (!imagePath) return "";
  const s = String(imagePath);
  if (s.startsWith("http://") || s.startsWith("https://")) return s;
  const base = (process.env.API_PUBLIC_URL || "").replace(/\/$/, "");
  if (s.startsWith("/")) return base ? `${base}${s}` : s;
  return base ? `${base}/${s}` : s;
}
