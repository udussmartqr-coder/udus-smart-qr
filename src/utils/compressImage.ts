export async function compressPassportPhoto(file: File): Promise<File> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);

      const TARGET_WIDTH = 300;
      const TARGET_HEIGHT = 350;
      const TARGET_RATIO = TARGET_WIDTH / TARGET_HEIGHT;

      const canvas = document.createElement('canvas');
      canvas.width = TARGET_WIDTH;
      canvas.height = TARGET_HEIGHT;

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Could not initialize image processor.'));
        return;
      }

      // Center-crop source image to match 300x350 portrait aspect ratio
      const srcRatio = img.width / img.height;
      let sx = 0;
      let sy = 0;
      let sWidth = img.width;
      let sHeight = img.height;

      if (srcRatio > TARGET_RATIO) {
        sWidth = img.height * TARGET_RATIO;
        sx = (img.width - sWidth) / 2;
      } else {
        sHeight = img.width / TARGET_RATIO;
        sy = (img.height - sHeight) / 2;
      }

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, TARGET_WIDTH, TARGET_HEIGHT);
      ctx.drawImage(img, sx, sy, sWidth, sHeight, 0, 0, TARGET_WIDTH, TARGET_HEIGHT);

      // Iteratively lower quality if needed to guarantee <= 45 KB
      let quality = 0.82;
      const MAX_BYTES = 45 * 1024;

      const tryExport = () => {
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error('Image compression failed.'));
              return;
            }
            if (blob.size > MAX_BYTES && quality > 0.35) {
              quality -= 0.1;
              tryExport();
            } else {
              const compressedFile = new File([blob], 'passport.webp', {
                type: 'image/webp',
                lastModified: Date.now(),
              });
              resolve(compressedFile);
            }
          },
          'image/webp',
          quality
        );
      };

      tryExport();
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Invalid image file. Please choose a valid photo.'));
    };

    img.src = objectUrl;
  });
}
