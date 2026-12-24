import { Box3, ExtrudeGeometry, Group, Mesh, MeshPhongMaterial, Path, Shape, Vector2, Vector3 } from 'three';
import ModelGenerator from '@/v3d/generator/ModelGenerator';
import { Keychain, Text } from '@/v3d/entity';
import { RectangleRoundedShape, RectangleShape } from '@/v3d/primitives/shape';

// Front elevation at 1:10 of the drawing; (0, 0) is the shoulder of the tab.
export const reference = { width: 196.9, height: 141.8 };
export const stelePlacements = ['topRight', 'topLeft'];
export const maxStandHeight = 2000;

export function defaultSteleSettings() {
  const text = (message) => new Text({ active: true, message, size: 4, depth: 1, color: '#ff0000' });
  return {
    width: 40, height: 30, depth: 3, heartDepth: 4, topRadius: 3, standRadius: 3, standEnabled: true, clearanceEnabled: true,
    standDepth: 3, standDepthRatio: null, bodyColor: '#ffffff', standColor: '#ffffff', heartColor: '#ff0000',
    left: text('Я'), right: text('VSQR'), leftRotation: 90,
    keychain: new Keychain({ active: true, placement: 'topRight', holeDiameter: 3, borderWidth: 2, height: 1, color: '#ffffff' }),
  };
}

export function standDimensions({ width, height, depth: plate, clearanceEnabled = true, standDepthRatio, standDepth }) {
  const x = width / reference.width;
  const y = height / reference.height;
  const clearance = clearanceEnabled ? Math.min(0.15, 0.2 * Math.min(x, y)) : 0;
  // Keep at least 1 mm of material on either side of the slot for a thick stele.
  // In older files standDepthRatio is the size along Y relative to the plate width.
  // Keep that field for compatibility. Like the plate and heart, depth is now Z.
  const minHeight = Math.ceil(plate + 2 * clearance + 2);
  const requestedHeight = standDepthRatio == null ? Math.round(44 * x) : Number((width * standDepthRatio).toFixed(6));
  const footprintHeight = Math.min(maxStandHeight, Math.max(minHeight, requestedHeight));
  return { width: Math.round(140 * x), height: footprintHeight, minHeight, depth: standDepth, tenon: 12 * x, clearance };
}

export function radiusLimits(settings) {
  const { width, height } = settings;
  const sx = width / reference.width;
  const sy = height / reference.height;
  // The shorter arm end spans 28.9 drawing units on each axis. Both fillets share that edge.
  const halfEdge = 28.9 * Math.hypot(sx, sy) / 2;
  const top = halfEdge * Math.min(sx / sy, sy / sx);
  const stand = standDimensions(settings);
  return { topRadius: Math.floor(top * 10) / 10, standRadius: Math.min(stand.width, stand.height) / 2 };
}

// Saved models predating the depth control used drawing units for font size and plate thickness.
export function restoreSteleSettings(saved) {
  if (!saved || typeof saved !== 'object') return null;
  const s = JSON.parse(JSON.stringify(saved));
  if (!Object.hasOwn(s, 'standEnabled')) s.standEnabled = true;
  if (!Object.hasOwn(s, 'clearanceEnabled')) s.clearanceEnabled = true;
  if (!Object.hasOwn(s, 'standDepthRatio')) s.standDepthRatio = null;
  if (!Object.hasOwn(s, 'standDepth')) s.standDepth = Math.round(14 * (s.height / reference.height));
  if (!Object.hasOwn(s, 'depth')) {
    const scale = s.width / reference.width;
    s.depth = 6 * scale;
    s.topRadius = s.standRadius = s.leftRotation = 0;
    for (const label of [s.left, s.right]) {
      if (label && Number.isFinite(label.size)) label.size *= scale;
    }
    if (s.keychain?.placement === 'top') s.keychain.placement = 'topRight';
    if (s.keychain?.placement === 'left') s.keychain.placement = 'topLeft';
  }
  // Previously the heart was extruded in a fixed ratio to the body.
  if (!Object.hasOwn(s, 'heartDepth')) s.heartDepth = s.depth * 6.8 / 6;
  return s;
}

function extrude(shape, depth, color) {
  const geometry = new ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 12 });
  return new Mesh(geometry, new MeshPhongMaterial({ color }));
}

function rectangle(width, height) {
  return new RectangleShape({ x: -width / 2, y: -height / 2, w: width, h: height }).create();
}

function addLabel(body, generator, text, x, y, maxWidth, maxHeight, sx, sy, plate, rotation = 0) {
  if (!text.active || !text.message.trim()) return;
  // QR's Text form and mesh builder share multiline, font, depth and colour settings.
  generator.options.text = { ...text, offsetX: 0, offsetY: 0 };
  const label = generator.getTextMesh();
  const bounds = new Box3().setFromObject(label, true);
  if (bounds.isEmpty()) return;
  const center = bounds.getCenter(new Vector3());
  const size = bounds.getSize(new Vector3());
  const armScale = Math.hypot(sx, sy) / Math.SQRT2;
  const alongArm = maxWidth * armScale;
  const acrossArm = maxHeight * sx * sy / armScale;
  const fit = Math.min(1, alongArm / size.x, acrossArm / size.y);
  label.scale.set(fit, fit, 1);
  label.position.set(-center.x * fit, -center.y * fit, -bounds.min.z);
  const mount = new Group();
  mount.add(label);
  mount.rotation.z = Math.atan2(sy, sx) - rotation * Math.PI / 180;
  mount.position.set(x * sx + text.offsetX, y * sy + text.offsetY, plate - 0.05);
  body.add(mount);
}

// Each anchor is the midpoint of a free edge of an arm in the drawing.
const mounts = {
  topRight: [[93, 141.8], [121.9, 112.9]],
  topLeft: [[-75, 63.8], [-45, 93.8]],
};
const opposite = { topRight: 'topLeft', topLeft: 'topRight' };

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

function bodyOutline(sx, sy, tabLength, radius) {
  const outline = [
    [9, 0], [121.9, 112.9], [93, 141.8], [0, 48.8], [-45, 93.8], [-75, 63.8], [-11.2, 0],
  ];
  if (tabLength > 0) outline.push([-6, 0], [-6, -tabLength], [6, -tabLength], [6, 0]);
  const points = outline.map(([x, y]) => new Vector2(x * sx, y * sy));
  const shape = new Shape();
  shape.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) {
    const corner = points[i];
    if (radius === 0 || ![1, 2, 4, 5].includes(i)) {
      shape.lineTo(corner.x, corner.y);
      continue;
    }
    // Circular fillet in print mm. Limit each tangent to half an edge so neighbouring arcs fit.
    const back = points[i - 1].clone().sub(corner);
    const next = points[(i + 1) % points.length].clone().sub(corner);
    const halfAngleTan = Math.tan(back.angleTo(next) / 2);
    const setback = Math.min(radius / halfAngleTan, back.length() / 2, next.length() / 2);
    const r = setback * halfAngleTan;
    const start = corner.clone().addScaledVector(back.normalize(), setback);
    const end = corner.clone().addScaledVector(next.normalize(), setback);
    const center = start.clone().addScaledVector(new Vector2(back.y, -back.x), r);
    shape.lineTo(start.x, start.y);
    shape.absarc(center.x, center.y, r, start.sub(center).angle(), end.sub(center).angle(), false);
  }
  shape.closePath();
  return shape;
}

// Assembly coordinates use the shoulder of the tab as the origin. The slot
// is centred through the plate, independent of the relief and lettering.
export function positionSteleOnStand(body, stand, { depth, standDepth }) {
  body.position.set(0, 0, 0);
  stand.rotation.x = -Math.PI / 2;
  stand.position.set(0, -standDepth, depth / 2);
}

export function createStele(settings) {
  const { width, height, depth, topRadius, standRadius, leftRotation, bodyColor, heartColor, standColor, left, right, keychain } = settings;
  const sx = width / reference.width;
  const sy = height / reference.height;
  const dims = standDimensions(settings);
  const body = new Group();
  body.userData.printObjectName = 'Stele';
  const profile = new Group();
  const tabLength = settings.standEnabled ? Math.min(13, (dims.depth - dims.clearance) / sy) : 0;
  profile.add(extrude(bodyOutline(sx, sy, tabLength, topRadius), depth, bodyColor));

  const heart = new Shape();
  heart.moveTo(0, 43);
  heart.bezierCurveTo(-8, 52, -37, 76, -37, 95);
  heart.bezierCurveTo(-37, 117, -12, 125, 0, 109);
  heart.bezierCurveTo(13, 125, 38, 117, 38, 95);
  heart.bezierCurveTo(38, 78, 13, 57, 0, 43);
  const heartMesh = extrude(heart, settings.heartDepth, heartColor);
  heartMesh.scale.set(sx, sy, 1);
  profile.add(heartMesh);
  body.add(profile);

  const generator = new ModelGenerator({
    base: { width: 0, height: 0, depth: 0, color: bodyColor },
    code: { active: false, margin: 0 }, border: { active: false },
  });
  addLabel(body, generator, left, -29, 53, 31, 23, sx, sy, depth, leftRotation);
  addLabel(body, generator, right, 47, 68, 146, 20, sx, sy, depth);
  if (keychain.active) {
    addLoop(body, generator, keychain, keychain.placement, sx, sy, depth);
    if (keychain.mirror) addLoop(body, generator, keychain, opposite[keychain.placement], sx, sy, depth);
  }
  generator.materialBase.dispose();
  generator.materialDetail.dispose();

  const bounds = new Box3().setFromObject(body, true);
  body.position.set(-bounds.min.x, -bounds.min.y, 0);
  if (!settings.standEnabled) return { body, stand: null };

  const footprint = standRadius > 0
    ? new RectangleRoundedShape({ x: -dims.width / 2, y: -dims.height / 2, w: dims.width, h: dims.height, r: Math.min(standRadius, dims.width / 2, dims.height / 2) }).create()
    : rectangle(dims.width, dims.height);
  const slot = rectangle(dims.tenon + 2 * dims.clearance, depth + 2 * dims.clearance);
  footprint.holes.push(new Path(slot.getPoints().reverse()));
  const stand = extrude(footprint, dims.depth, standColor);
  stand.userData.printObjectName = 'Stand';

  // The scene and every exporter use these same laid-out parts.
  stand.position.set((bounds.max.x - bounds.min.x) / 2, bounds.max.y - bounds.min.y + 4 + dims.height / 2, 0);
  return { body, stand };
}
