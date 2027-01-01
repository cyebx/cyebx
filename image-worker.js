// Only private, local images and same-origin built-in backgrounds are decoded here.
onmessage = async ({ data: { file, blur = 0, width = 0 } }) => {
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
    const draw = async (max, q, amount = 0) => {
      let factor = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
      const w = Math.max(1, Math.round(bitmap.width * factor)),
        h = Math.max(1, Math.round(bitmap.height * factor));
      const canvas = new OffscreenCanvas(w, h),
        ctx = canvas.getContext("2d");
      const margin = amount ? Math.ceil(amount * 2) : 0;
      if (amount) ctx.filter = "blur(" + amount + "px)";
      ctx.drawImage(bitmap, -margin, -margin, w + 2 * margin, h + 2 * margin);
      const result = await canvas.convertToBlob({
        type: file.type === "image/jpeg" && max > 360 ? "image/jpeg" : "image/webp",
        quality: q,
      });
      canvas.width = 1;
      return result;
    };
    if (width) postMessage({ image: await draw(width, 0.86, blur) });
    else
      postMessage({
        thumb: await draw(360, 0.76),
        Performance: await draw(1366, 0.78),
        Balanced: await draw(1920, 0.86),
        Quality: await draw(2880, 0.93),
      });
  } catch {
    postMessage({ error: true });
  } finally {
    bitmap?.close();
    close();
  }
};
