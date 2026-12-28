import { JPEG, MAX_PHOTO_LENGTH } from "@/lib/hr/lettings/portal";

const SIZES = [1600, 1200, 900, 640];

/** Makes a small copy of a photo in the browser. Redrawing it also removes the place and time hidden inside. */
export async function shrinkPhoto(file: File): Promise<string> {
  const bad = new Error("This photo could not be opened. Try a screenshot of it instead.");
  if (!file.type.startsWith("image/")) throw new Error("Choose a photo.");
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw bad;
  }
  try {
    for (const size of SIZES) {
      const scale = Math.min(1, size / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const context = canvas.getContext("2d");
      if (!context) throw bad;
      // See-through pictures would otherwise turn black.
      context.fillStyle = "white";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const image = canvas.toDataURL("image/jpeg", 0.8);
      if (image.length <= MAX_PHOTO_LENGTH && JPEG.test(image)) return image;
    }
  } finally {
    bitmap.close();
  }
  throw bad;
}
