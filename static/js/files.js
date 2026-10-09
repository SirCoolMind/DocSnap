// What DocSnap can open, and how big a page it hands to the engines. Pure, so it is unit-tested.

export const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif", "image/bmp"];
const IMAGE_EXT = /\.(png|jpe?g|webp|gif|bmp)$/i;
const HEIC = /\.(heic|heif)$/i;

// The long side of a page sent to OCR. Bigger photos are scaled down: Tesseract gains nothing past this
// and slows down sharply.
export const MAX_SIDE = 4000;

// PDF pages are drawn at about 250 dpi (an A4 page is ~2100 x 3000 px), the sweet spot for Tesseract.
export const PDF_LONG_SIDE = 3000;

// "image", "pdf", "heic" (a phone photo the browser cannot decode) or null for anything else.
export function kindOf(file) {
  const type = (file.type || "").toLowerCase();
  const name = file.name || "";
  if (type === "application/pdf" || /\.pdf$/i.test(name)) return "pdf";
  if (type === "image/heic" || type === "image/heif" || HEIC.test(name)) return "heic";
  if (IMAGE_TYPES.includes(type) || (!type && IMAGE_EXT.test(name))) return "image";
  return null;
}

// Scale factor (never above 1) that fits w x h inside maxSide on its long side.
export function fitScale(w, h, maxSide = MAX_SIDE) {
  const long = Math.max(w, h);
  return long > maxSide ? maxSide / long : 1;
}

// "820 KB", "3.4 MB": for file sizes and the model download.
export function sizeLabel(bytes, locale = "en") {
  const fmt = (n, digits) => n.toLocaleString(locale, { maximumFractionDigits: digits });
  if (bytes < 1000 * 1000) return `${fmt(Math.max(1, Math.round(bytes / 1000)), 0)} KB`;
  return `${fmt(bytes / 1e6, bytes < 1e8 ? 1 : 0)} MB`;
}
