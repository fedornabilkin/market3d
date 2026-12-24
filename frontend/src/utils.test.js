import { describe, expect, it, vi } from 'vitest';
import { trimCanvas } from './utils';

function frame(width, height, points) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (const [x, y, alpha] of points) data[(y * width + x) * 4 + 3] = alpha;
  const pixels = { width, height, data };
  const ctx = {
    drawImage: vi.fn(),
    getImageData: vi.fn(() => pixels),

  };
  const copy = { getContext: () => ctx };
  const source = { width, height, getContext: () => ctx, ownerDocument: { createElement: () => copy } };
  return { source, copy, ctx };
}

describe('trimCanvas', () => {
  it.each([
    ['separate parts and translucent edges', [[3, 2, 1], [6, 4, 255], [4, 5, 64]], 3, 2, 4, 4],
    ['one visible pixel', [[8, 3, 128]], 8, 3, 1, 1],
    ['opposite corners on the frame edges', [[0, 6, 255], [9, 0, 255]], 0, 0, 10, 7],
    ['a flat horizontal edge', [[2, 6, 255], [8, 6, 255]], 2, 6, 7, 1],
  ])('adds equal padding around %s without resizing the source', (_, points, x, y, w, h) => {
    const { source, copy, ctx } = frame(10, 7, points);
    expect(trimCanvas(source, 2)).toBe(copy);
    expect(source).toMatchObject({ width: 10, height: 7 });
    expect(copy).toMatchObject({ width: w + 4, height: h + 4 });
    expect(ctx.drawImage).toHaveBeenCalledWith(source, x, y, w, h, 2, 2, w, h);
  });

  it.each([
    [1024, 7, 3, 1024, 457],
    [2048, 3, 7, 896, 2048],
    [4096, 8, 8, 4096, 4096],
  ])('includes both margins in the requested %i px long edge', (size, w, h, width, height) => {
    const { source, copy, ctx } = frame(10, 10, [[1, 1, 1], [w, h, 255]]);
    expect(trimCanvas(source, 16, size)).toBe(copy);
    expect(copy).toMatchObject({ width, height });
    expect(ctx.drawImage).toHaveBeenCalledWith(source, 1, 1, w, h, 16, 16, width - 32, height - 32);
  });

  it('keeps an empty frame intact when the model is outside the viewport', () => {
    const { source, ctx } = frame(10, 7, []);
    expect(trimCanvas(source, 16)).toBe(source);
    expect(ctx.drawImage).not.toHaveBeenCalled();
  });
});
