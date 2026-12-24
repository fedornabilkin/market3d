import { Box3, Group, Scene, Vector3 } from 'three';
import { positionSteleOnStand } from './SteleGenerator';

// Keep the orbit, pan and relative zoom as a part grows or the viewport
// changes shape. The original framing is supplied by Box.placeAndFocusModel.
export function updatePrintFrame(box, previous) {
  const bounds = new Box3().setFromObject(box.sceneGraphRoot);
  const center = bounds.getCenter(new Vector3());
  const size = bounds.getSize(new Vector3());
  const span = Math.max(size.y, size.x / box.camera.aspect, size.z);
  if (previous && (span !== previous.span || !center.equals(previous.center))) {
    const target = box.preview?.printTarget ?? box.controls.target;
    for (const point of [box.camera.position, target]) {
      point.sub(previous.center).multiplyScalar(span / previous.span).add(center);
    }
    if (!box.preview) box.controls.update();
  }
  return { span, center };
}

// Only the transforms and camera are independent. The print scene owns all
// geometries and materials, including the grid with its live theme colours.
export class StelePreview {
  scene = new Scene();
  parts = new Group();

  constructor(box) {
    this.box = box;
    this.scene.background = box.scene.background;
    this.grid = box.grid.clone();
    this.grid.rotation.x = -Math.PI / 2;
    this.scene.add(this.grid, this.parts);
    for (const light of box.scene.children.filter(node => node.isLight)) {
      this.scene.add(light.clone());
    }
    this.camera = box.camera.clone();
    this.camera.fov = 32;
  }

  show(dimensions) {
    const { controls } = this.box;
    const { backing, base } = this.box.getNodes();
    const body = backing.clone();
    const stand = base.clone();
    positionSteleOnStand(body, stand, dimensions);
    this.parts.clear().add(body, stand);
    this.grid.position.set(0, -dimensions.standDepth - 0.01, dimensions.depth / 2);

    if (!this.box.preview) {
      this.printTarget = controls.target.clone();
      controls.object = this.camera;
      this.box.preview = this;
      this.distance = null;
    }
    this.fit();
  }

  fit() {
    const { camera, box: { controls } } = this;
    camera.aspect = this.box.camera.aspect;
    camera.updateProjectionMatrix();
    const bounds = new Box3().setFromObject(this.parts, true);
    const size = bounds.getSize(new Vector3());
    // Keep the user's orbit and relative zoom when editing dimensions.
    const offset = this.distance
      ? camera.position.clone().sub(controls.target).divideScalar(this.distance)
      : new Vector3(-0.3, 0.25, 1).normalize();
    const span = Math.max(size.y, size.x / camera.aspect, size.z);
    this.distance = span * 0.63 / Math.tan(camera.fov * Math.PI / 360) + size.z / 2;
    bounds.getCenter(controls.target);
    camera.position.copy(controls.target).addScaledVector(offset, this.distance);
    controls.update();
  }

  hide() {
    const { controls } = this.box;
    this.box.preview = null;
    controls.object = this.box.camera;
    controls.target.copy(this.printTarget);
    this.parts.clear();
    controls.update();
  }
}
