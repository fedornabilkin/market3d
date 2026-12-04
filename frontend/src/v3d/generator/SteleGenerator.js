import { Box3, ExtrudeGeometry, Group, Mesh, MeshPhongMaterial, Path, Shape, Vector2, Vector3 } from 'three';
import ModelGenerator from '@/v3d/generator/ModelGenerator';
import { Keychain, Text } from '@/v3d/entity';
import { RectangleShape } from '@/v3d/primitives/shape';

// Front elevation at 1:10 of the drawing; (0, 0) is the shoulder of the tab.
export const reference = { width: 196.9, height: 141.8 };
const clearance = 0.2; // per side, in print mm regardless of scale

export function defaultSteleSettings() {
  const text = (message) => new Text({ active: true, message, size: 20, depth: 1, color: '#ff0000' });
  return {
    width: 190, height: 135, bodyColor: '#ffffff', standColor: '#ffffff', heartColor: '#ff0000',
    left: text('Я'), right: text('VSQR'),
    keychain: new Keychain({ active: true, placement: 'topRight', color: '#ffffff' }),
  };
}

export function standDimensions(width, height) {
  const x = width / reference.width;
  const y = height / reference.height;
  return { width: Math.round(140 * x), depth: Math.round(44 * x), height: Math.round(14 * y), plate: 6 * x, tenon: 12 * x };
}

function extrude(shape, depth, color) {
  const geometry = new ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 12 });
  return new Mesh(geometry, new MeshPhongMaterial({ color }));
}

function rectangle(width, height) {
  return new RectangleShape({ x: -width / 2, y: -height / 2, w: width, h: height }).create();
}

function addLabel(body, generator, text, x, y, maxWidth, maxHeight, sx, sy, plate) {
  if (!text.active || !text.message.trim()) return;
  // QR's Text form and mesh builder share multiline, font, depth and colour settings.
  generator.options.text = { ...text, offsetX: 0, offsetY: 0 };
  const label = generator.getTextMesh();
  const bounds = new Box3().setFromObject(label, true);
  if (bounds.isEmpty()) return;
  const center = bounds.getCenter(new Vector3());
  const size = bounds.getSize(new Vector3());
  const fit = Math.min(1, maxWidth / size.x, maxHeight / size.y);
  label.scale.set(fit, fit, 1);
  label.position.set(-center.x * fit, -center.y * fit, -bounds.min.z);
  const arm = new Group();
  arm.add(label);
  arm.rotation.z = Math.PI / 4;
  const mount = new Group();
  mount.add(arm);
  mount.scale.set(sx, sy, 1);
  mount.position.set(x * sx + text.offsetX, y * sy + text.offsetY, plate - 0.05);
  body.add(mount);
}

// Each anchor is the midpoint of a free edge of an arm in the drawing.
const mounts = {
  topRight: [[93, 141.8], [121.9, 112.9]],
  topLeft: [[-75, 63.8], [-45, 93.8]],
  top: [[48, 96.8], [93, 141.8]],
  left: [[-11.2, 0], [-75, 63.8]],
};
const opposite = { topRight: 'topLeft', topLeft: 'topRight', top: 'left', left: 'top' };

function addLoop(body, generator, kc, placement, sx, sy, plate) {
  const [a, b] = mounts[placement];
  // Generate a top-facing tab, then align it with this sloped edge.
  generator.options.keychain = { ...kc, placement: 'top', mirror: false, offsetX: 0, offsetY: 0 };
  generator.options.base.depth = plate;
  const tab = generator.getKeychainMesh();
  const mount = new Group();
  mount.rotation.z = Math.atan2((b[1] - a[1]) * sy, (b[0] - a[0]) * sx);
  mount.position.set((a[0] + b[0]) * sx / 2 + kc.offsetX, (a[1] + b[1]) * sy / 2 + kc.offsetY, 0);
  mount.add(tab);
  body.add(mount);
}

export function createStele(settings) {
  const { width, height, bodyColor, heartColor, standColor, left, right, keychain } = settings;
  const sx = width / reference.width;
  const sy = height / reference.height;
  const dims = standDimensions(width, height);
  const body = new Group();
  const profile = new Group();
  profile.scale.set(sx, sy, sx);
  const tabLength = Math.min(13, (dims.height - clearance) / sy);
  const outline = [
    [-6, -tabLength], [6, -tabLength], [6, 0], [9, 0], [121.9, 112.9],
    [93, 141.8], [0, 48.8], [-45, 93.8], [-75, 63.8], [-11.2, 0], [-6, 0],
  ];
  profile.add(extrude(new Shape(outline.map(([x, y]) => new Vector2(x, y))), 6, bodyColor));

  const heart = new Shape();
  heart.moveTo(0, 43);
  heart.bezierCurveTo(-8, 52, -37, 76, -37, 95);
  heart.bezierCurveTo(-37, 117, -12, 125, 0, 109);
  heart.bezierCurveTo(13, 125, 38, 117, 38, 95);
  heart.bezierCurveTo(38, 78, 13, 57, 0, 43);
  profile.add(extrude(heart, 6.8, heartColor));
  body.add(profile);

  const generator = new ModelGenerator({
    base: { width: 0, height: 0, depth: 0, color: bodyColor },
    code: { active: false, margin: 0 }, border: { active: false },
  });
  addLabel(body, generator, left, -29, 53, 31, 23, sx, sy, dims.plate);
  addLabel(body, generator, right, 47, 68, 146, 20, sx, sy, dims.plate);
  if (keychain.active) {
    addLoop(body, generator, keychain, keychain.placement, sx, sy, dims.plate);
    if (keychain.mirror) addLoop(body, generator, keychain, opposite[keychain.placement], sx, sy, dims.plate);
  }
  generator.materialBase.dispose();
  generator.materialDetail.dispose();

  const footprint = rectangle(dims.width, dims.depth);
  const slot = rectangle(dims.tenon + 2 * clearance, dims.plate + 2 * clearance);
  footprint.holes.push(new Path(slot.getPoints().reverse()));
  const stand = extrude(footprint, dims.height, standColor);

  // The scene and every exporter use these same laid-out parts.
  const bounds = new Box3().setFromObject(body, true);
  body.position.set(-bounds.min.x, -bounds.min.y, 0);
  stand.position.set((bounds.max.x - bounds.min.x) / 2, bounds.max.y - bounds.min.y + 4 + dims.depth / 2, 0);
  return { body, stand };
}
