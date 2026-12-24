import { describe, expect, it, vi } from 'vitest';
import { trimCanvas } from './utils';

function frame(width, height, points) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (const [x, y, alpha] of points) data[(y * width + x) * 4 + 3] = alpha;
  const pixels = { width, height, data };
  const ctx = {
    drawImage: vi.fn(),
    getImageData: vi.fn(() => pixels),
    putImageData: vi.fn(),
  };
  const copy = { getContext: () => ctx };
  const source = { width, height, ownerDocument: { createElement: () => copy } };
  return { source, copy, ctx, pixels };
}

describe('trimCanvas', () => {
  it.each([
    ['separate parts and translucent edges', [[3, 2, 1], [6, 4, 255], [4, 5, 64]], 3, 2, 4, 4],
    ['one visible pixel', [[8, 3, 128]], 8, 3, 1, 1],
    ['opposite corners on the frame edges', [[0, 6, 255], [9, 0, 255]], 0, 0, 10, 7],
    ['a flat horizontal edge', [[2, 6, 255], [8, 6, 255]], 2, 6, 7, 1],
  ])('adds equal padding around %s without resizing the source', (_, points, x, y, w, h) => {
    const { source, copy, ctx, pixels } = frame(10, 7, points);
    expect(trimCanvas(source, 2)).toBe(copy);
    expect(source).toMatchObject({ width: 10, height: 7 });
    expect(copy).toMatchObject({ width: w + 4, height: h + 4 });
    expect(ctx.drawImage).toHaveBeenCalledWith(source, 0, 0);
    expect(ctx.putImageData).toHaveBeenCalledWith(pixels, 2 - x, 2 - y, x, y, w, h);
  });

  it('keeps an empty frame intact when the model is outside the viewport', () => {
    const { source, ctx } = frame(10, 7, []);
    expect(trimCanvas(source, 16)).toBe(source);
    expect(ctx.putImageData).not.toHaveBeenCalled();
  });
});
