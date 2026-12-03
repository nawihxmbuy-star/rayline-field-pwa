import imageCompression from "browser-image-compression";

async function compressFastWithCanvas(file: File): Promise<File> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      try {
        const maxDim = 1440;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          reject(new Error("Canvas not supported"));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (blob) => {
            URL.revokeObjectURL(objectUrl);
            if (!blob) {
              reject(new Error("Canvas toBlob failed"));
              return;
            }
            const safeName = file.name.replace(/\.[^.]+$/, "") + ".jpg";
            resolve(new File([blob], safeName, { type: "image/jpeg" }));
          },
          "image/jpeg",
          0.78
        );
      } catch (e) {
        URL.revokeObjectURL(objectUrl);
        reject(e);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Image load failed"));
    };
    img.src = objectUrl;
  });
}

export async function compressFieldPhoto(file: File): Promise<File> {
  // Fast single-pass Canvas resize first (~0.2-0.4s/photo)
  try {
    const fast = await compressFastWithCanvas(file);
    if (fast.size <= 550 * 1024) {
      return fast;
    }
    return await imageCompression(fast, {
      maxSizeMB: 0.4,
      maxWidthOrHeight: 1440,
      useWebWorker: false,
      maxIteration: 4,
      fileType: "image/jpeg",
      initialQuality: 0.76,
    });
  } catch {
    return file;
  }
}
