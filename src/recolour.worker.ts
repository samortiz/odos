/**
 * Recolours a sheet's pixels off the main thread (assets.ts, recolourAsync): each colour in
 * `swap` becomes its pair, the rest stay. A big sheet takes up to a tenth of a second, too
 * long for a frame once creatures spawn in sight of the player.
 */
import { recolourPixels } from "./pixels";

interface Job {
  id: number;
  image: ImageBitmap;
  swap: [number, number][];
}

self.onmessage = (e: MessageEvent<Job>) => {
  const { id, image, swap } = e.data;
  const canvas = new OffscreenCanvas(image.width, image.height);
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(image, 0, 0);
  image.close();
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  recolourPixels(pixels.data, new Map(swap));
  ctx.putImageData(pixels, 0, 0);
  const out = canvas.transferToImageBitmap();
  (self as unknown as Worker).postMessage({ id, image: out }, [out]);
};
