import { Matrix4, Vector3 } from 'three';
import { PNG_PADDING } from './pngSizes';

/** Use only the active view's angle and field of view, independent of screen, pan and zoom. */
export function cameraForPNG(camera, model, size) {
  const view = camera.clone();
  view.position.set(0, 0, 0);
  view.aspect = 1;
  view.zoom = 1;
  view.updateProjectionMatrix();
  view.updateMatrixWorld();
  model.updateWorldMatrix(true, true);

  const scaleX = view.projectionMatrix.elements[0];
  const scaleY = view.projectionMatrix.elements[5];
  const toCamera = new Matrix4();
  const point = new Vector3();
  let left = -Infinity, right = -Infinity, top = -Infinity, bottom = -Infinity;
  let nearest = -Infinity, farthest = Infinity;

  // In camera space we look down -Z. A vertex fits the right edge when
  // z + x * scaleX <= 0. Track the tightest constraint for each of the four edges.
  model.traverseVisible(mesh => {
    if (!mesh.isMesh || mesh.material.visible === false) return;
    const positions = mesh.geometry.getAttribute('position');
    if (!positions) return;
    toCamera.multiplyMatrices(view.matrixWorldInverse, mesh.matrixWorld);
    for (let i = 0; i < positions.count; i++) {
      const { x, y, z } = point.fromBufferAttribute(positions, i).applyMatrix4(toCamera);
      right = Math.max(right, z + x * scaleX);
      left = Math.max(left, z - x * scaleX);
      top = Math.max(top, z + y * scaleY);
      bottom = Math.max(bottom, z - y * scaleY);
      nearest = Math.max(nearest, z);
      farthest = Math.min(farthest, z);
    }
  });

  // Balance opposing edges in a square frame. Set the margin afterwards so
  // changing output resolution never changes the perspective of the model.
  if (Number.isFinite(nearest)) {
    const distance = Math.max((left + right) / 2, (top + bottom) / 2, nearest + view.near * 1.01);
    view.translateX((right - left) / (2 * scaleX));
    view.translateY((top - bottom) / (2 * scaleY));
    view.translateZ(distance);
    view.far = Math.max(view.far, (distance - farthest) * 1.01);
    view.updateMatrixWorld();
  }
  view.zoom = (size - 2 * PNG_PADDING) / size;
  view.updateProjectionMatrix();
  return view;
}
