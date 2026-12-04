// Pixel work shared by the main thread and the recolour worker (no DOM).

/** Swaps each opaque pixel's colour found in `swap` (0xRRGGBB to 0xRRGGBB). */
export function recolourPixels(d: Uint8ClampedArray, swap: Map<number, number>): void {
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    const to = swap.get((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]);
    if (to === undefined) continue;
    d[i] = to >> 16;
    d[i + 1] = (to >> 8) & 255;
    d[i + 2] = to & 255;
  }
}
