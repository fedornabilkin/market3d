import { standDimensions } from '@/v3d/generator/SteleGenerator';

function caption(label) {
  if (!label.active) return '';
  const text = label.message.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
  return Array.from(text).slice(0, 16).join('');
}

function dimensions({ width, height, depth }) {
  return [width, height, depth].map(value => Number(Number(value).toFixed(6))).join('x');
}

let lastStamp = 0;

export function buildSteleFileName({ stele }) {
  const parts = ['stele', caption(stele.left), caption(stele.right), dimensions(stele), `heart${stele.heartDepth}`];
  if (stele.standEnabled) parts.push(`stand${dimensions(standDimensions(stele))}`);
  if (stele.keychain.active) parts.push(stele.keychain.mirror ? 'key2' : 'key');
  lastStamp = Math.max(Date.now(), lastStamp + 1);
  return [...parts.filter(Boolean), lastStamp].join('_');
}
