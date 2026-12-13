export interface CompressedImageResult {
  dataUrl: string;
  sizeKb: number;
}

export async function compressImageToDataUrl(
  file: File,
  maxWidth = 720,
  quality = 0.65
): Promise<CompressedImageResult> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image format.'));
      img.onload = () => {
        let w = img.width;
        let h = img.height;
        if (w > maxWidth) {
          h = Math.round((h * maxWidth) / w);
          w = maxWidth;
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);

        let currentW = w;
        let currentH = h;
        let q = quality;
        let dataUrl = canvas.toDataURL('image/jpeg', q);

        while (dataUrl.length > 180000 && (q > 0.35 || currentW > 320)) {
          if (q > 0.35) {
            q -= 0.1;
          } else {
            currentW = Math.round(currentW * 0.75);
            currentH = Math.round(currentH * 0.75);
            canvas.width = currentW;
            canvas.height = currentH;
            ctx.drawImage(img, 0, 0, currentW, currentH);
            q = 0.55;
          }
          dataUrl = canvas.toDataURL('image/jpeg', q);
        }
        resolve({
          dataUrl,
          sizeKb: Math.round((dataUrl.length * 3) / 4 / 1024),
        });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
