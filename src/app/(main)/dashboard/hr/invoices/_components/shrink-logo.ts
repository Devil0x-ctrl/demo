import { isLogo } from "@/lib/hr/logo";

/** Widest first. Even the largest stays sharp on paper at the size an invoice shows it. */
const WIDTHS = [720, 480, 320];
const LARGEST_FILE = 15 * 1024 * 1024;

/** Makes a small copy of a logo in the browser. PNG keeps a see-through background. */
export async function shrinkLogo(file: File): Promise<string> {
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
    throw new Error("Choose a PNG, JPG or WebP picture.");
  }
  if (file.size > LARGEST_FILE) throw new Error("That picture is too big. Choose one under 15 MB.");
  const bad = new Error("This picture could not be opened. Try a different one.");
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw bad;
  }
  try {
    for (const type of ["image/png", "image/jpeg"]) {
      for (const width of WIDTHS) {
        const scale = Math.min(1, width / bitmap.width, width / 2 / bitmap.height);
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(bitmap.width * scale));
        canvas.height = Math.max(1, Math.round(bitmap.height * scale));
        const context = canvas.getContext("2d");
        if (!context) throw bad;
        if (type === "image/jpeg") {
          // JPG has no see-through parts. They would turn black.
          context.fillStyle = "white";
          context.fillRect(0, 0, canvas.width, canvas.height);
        }
        context.imageSmoothingQuality = "high";
        context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        const logo = canvas.toDataURL(type, 0.9);
        if (isLogo(logo)) return logo;
      }
    }
  } finally {
    bitmap.close();
  }
  throw bad;
}
