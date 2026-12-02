const MAX_WIDTH = 1200;
const MAX_FILE_SIZE = 300_000;
const ACCEPTED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

function canvasToBlob(canvas: HTMLCanvasElement, quality: number) {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Browser gagal mengompres foto bukti."));
      },
      "image/webp",
      quality,
    );
  });
}

export async function compressProofImage(file: File): Promise<File> {
  if (!ACCEPTED_IMAGE_TYPES.has(file.type)) {
    throw new Error("Foto bukti harus berformat JPG, PNG, atau WEBP.");
  }

  const image = await createImageBitmap(file);
  try {
    let width = Math.min(image.width, MAX_WIDTH);
    let height = Math.round(image.height * (width / image.width));
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) {
      throw new Error("Browser tidak mendukung kompresi gambar.");
    }

    while (width >= 320) {
      canvas.width = width;
      canvas.height = height;
      context.clearRect(0, 0, width, height);
      context.drawImage(image, 0, 0, width, height);

      for (const quality of [0.75, 0.65, 0.55, 0.45, 0.35]) {
        const blob = await canvasToBlob(canvas, quality);
        if (blob.size < MAX_FILE_SIZE) {
          const baseName = file.name.replace(/\.[^.]+$/, "") || "bukti";
          return new File([blob], `${baseName}.webp`, {
            type: "image/webp",
            lastModified: Date.now(),
          });
        }
      }

      width = Math.floor(width * 0.85);
      height = Math.max(1, Math.round(image.height * (width / image.width)));
    }
  } finally {
    image.close();
  }

  throw new Error(
    "Foto masih lebih besar dari 300 KB setelah dikompres. Pilih foto dengan resolusi lebih rendah.",
  );
}
