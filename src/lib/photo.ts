/**
 * Prepares a photo for the photoMatch demo: the IDfier API takes a JPEG or
 * PNG of at most 3 MB, so the picked file is drawn onto a canvas and saved as
 * a JPEG about 1080 px wide (well under the limit). Browser only.
 */
const MAX_SIDE = 1080;
const QUALITY = 0.85;

export async function photoToJpegDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Choose an image file.");

  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      // e.g. HEIC in a browser that can't display it
      el.onerror = () => reject(new Error("This browser can't read that image. Try a JPEG or PNG."));
      el.src = url;
    });

    const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Couldn't process the image.");
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", QUALITY);
  } finally {
    URL.revokeObjectURL(url);
  }
}
