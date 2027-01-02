import { mainColour } from "@/lib/hr/invoice-design";

const SIZE = 64;

/** Reads the brand colour out of the company's own logo, in the browser. Null when the logo has no colour. */
export async function logoColour(logo: string): Promise<string | null> {
  try {
    const picture = new Image();
    picture.src = logo;
    await picture.decode();
    const canvas = document.createElement("canvas");
    canvas.width = SIZE;
    canvas.height = SIZE;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) return null;
    context.drawImage(picture, 0, 0, SIZE, SIZE);
    return mainColour(context.getImageData(0, 0, SIZE, SIZE).data);
  } catch {
    // Some browsers block reading pictures. The ready-made colours still work.
    return null;
  }
}
