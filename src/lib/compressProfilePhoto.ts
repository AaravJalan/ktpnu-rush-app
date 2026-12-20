const MAX_EDGE = 768;
const TARGET_BYTES = 200 * 1024;

function encodeJpeg(canvas: HTMLCanvasElement, quality: number) {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => blob?.size ? resolve(blob) : reject(new Error("Could not compress this photo.")),
      "image/jpeg",
      quality
    );
  });
}

export async function compressProfilePhoto(file: File): Promise<Blob> {
  const image = await createImageBitmap(file);
  try {
    const scale = Math.min(1, MAX_EDGE / Math.max(image.width, image.height));
    if (scale === 1 && file.size <= TARGET_BYTES) return file;

    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Could not resize this photo.");

    // Transparent areas in PNG uploads would otherwise turn black in JPEG.
    context.fillStyle = "white";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.imageSmoothingQuality = "high";
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    let jpeg = await encodeJpeg(canvas, 0.85);
    if (jpeg.size > TARGET_BYTES) jpeg = await encodeJpeg(canvas, 0.72);
    return jpeg.size < file.size ? jpeg : file;
  } finally {
    image.close();
  }
}
