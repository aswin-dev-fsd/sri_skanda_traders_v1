interface Crop {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PreparedPhoto {
  blob: Blob;
  width: number;
  height: number;
}

/** Work from the whole photo, or percentages from the optional crop preview. */
export async function compressTilePhoto(source: Blob, limit: number, longSide: number, crop?: Crop): Promise<PreparedPhoto> {
  const bitmap = await createImageBitmap(source).catch(() => {
    throw new Error('This photo could not be opened. Choose a JPEG, PNG or WebP image.');
  });
  const canvas = document.createElement('canvas');
  try {
    const { x, y, width, height } = crop ?? { x: 0, y: 0, width: 100, height: 100 };
    const sw = bitmap.width * width / 100;
    const sh = bitmap.height * height / 100;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) throw new Error('This browser could not prepare the photo.');
    for (let side = longSide; side >= 400; side = Math.floor(side * 0.75)) {
      const scale = Math.min(1, side / Math.max(sw, sh));
      canvas.width = Math.max(1, Math.round(sw * scale));
      canvas.height = Math.max(1, Math.round(sh * scale));
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(bitmap, bitmap.width * x / 100, bitmap.height * y / 100, sw, sh, 0, 0, canvas.width, canvas.height);
      for (const quality of [0.86, 0.74, 0.62]) {
        const image = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
        if (image && image.size <= limit) return { blob: image, width: canvas.width, height: canvas.height };
      }
    }
    throw new Error('This photo could not be compressed. Try another copy.');
  } finally {
    bitmap.close();
  }
}
