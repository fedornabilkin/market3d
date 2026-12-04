import { Box3, ExtrudeGeometry, Group, Mesh, MeshPhongMaterial, Path, Shape, Vector2, Vector3 } from 'three';
import { Font } from 'three/examples/jsm/loaders/FontLoader.js';
import inter from '@/assets/fonts/Inter_ExtraBold.json';
import { RectangleShape } from '@/v3d/primitives/shape';

// Front elevation in mm at 1:10 of the reference. The origin is the
// centre of the joint, at the top face of the stand.
export const reference = { width: 196.9, height: 141.8 };
const font = new Font(inter);
const clearance = 0.2; // per side, in print mm regardless of scale

export function standDimensions(width, height) {
  const x = width / reference.width;
  const y = height / reference.height;
  return { width: 140 * x, depth: 44 * x, height: 14 * y, plate: 6 * x, tenon: 12 * x };
}

function extrude(shape, depth, color) {
  const geometry = new ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 12 });
  return new Mesh(geometry, new MeshPhongMaterial({ color }));
}

function rectangle(width, height) {
  return new RectangleShape({ x: -width / 2, y: -height / 2, w: width, h: height }).create();
}

function addLabel(group, text, x, y, angle, maxWidth, maxHeight) {
  if (!text.trim()) return;
  const shapes = font.generateShapes(text.trim(), 18);
  if (!shapes.length) return;
  const label = extrude(shapes, 1, 0xd95312);
  const bounds = new Box3().setFromObject(label);
  const size = bounds.getSize(new Vector3());
  const scale = Math.min(maxWidth / size.x, maxHeight / size.y);
  const center = bounds.getCenter(new Vector3());
  label.scale.set(scale, scale, 1);
  label.position.set(-center.x * scale, -center.y * scale, 5.85);
  const arm = new Group();
  arm.position.set(x, y, 0);
  arm.rotation.z = angle;
  arm.add(label);
  group.add(arm);
}

export function createStele({ width, height, leftText, rightText }) {
  const dims = standDimensions(width, height);
  const body = new Group();
  const outline = [
    [-6, -13], [6, -13], [6, 0], [9, 0], [121.9, 112.9],
    [93, 141.8], [0, 48.8], [-45, 93.8], [-75, 63.8], [-11.2, 0], [-6, 0],
  ];
  body.add(extrude(new Shape(outline.map(([x, y]) => new Vector2(x, y))), 6, 0xfff9ec));

  const heart = new Shape();
  heart.moveTo(0, 43);
  heart.bezierCurveTo(-8, 52, -37, 76, -37, 95);
  heart.bezierCurveTo(-37, 117, -12, 125, 0, 109);
  heart.bezierCurveTo(13, 125, 38, 117, 38, 95);
  heart.bezierCurveTo(38, 78, 13, 57, 0, 43);
  body.add(extrude(heart, 6.8, 0xd53226));
  addLabel(body, leftText, -29, 53, Math.PI / 4, 31, 23);
  addLabel(body, rightText, 47, 68, Math.PI / 4, 146, 20);
  body.scale.set(width / reference.width, height / reference.height, width / reference.width);

  const footprint = rectangle(dims.width, dims.depth);
  const slot = rectangle(dims.tenon + 2 * clearance, dims.plate + 2 * clearance);
  footprint.holes.push(new Path(slot.getPoints().reverse()));
  const stand = extrude(footprint, dims.height, 0xe4ddcd);
  return { body, stand };
}

// Keep the print coordinates of each part (flat back / flat bottom).
// Only the preview wrappers carry the assembly transforms.
export function assembleStele({ body, stand }, dims) {
  const upright = new Group();
  upright.position.set(0, dims.height, -dims.plate / 2);
  upright.add(body);
  const pedestal = new Group();
  pedestal.rotation.x = -Math.PI / 2;
  pedestal.add(stand);
  return { upright, pedestal };
}
