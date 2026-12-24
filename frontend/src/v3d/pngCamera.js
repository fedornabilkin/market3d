import { Matrix4, Vector3 } from 'three';

// Leave a small guard band for antialiasing. trimCanvas adds the exact pixel padding later.
const FRAME_LIMIT = 0.98;

/** Fit the visible parts using the active perspective, without changing the user's orbit. */
export function cameraForPNG(camera, model, aspect) {
  const view = camera.clone();
  view.aspect = aspect;
  view.updateProjectionMatrix();
  view.updateMatrixWorld();
  model.updateWorldMatrix(true, true);

  const scaleX = view.projectionMatrix.elements[0] / FRAME_LIMIT;
  const scaleY = view.projectionMatrix.elements[5] / FRAME_LIMIT;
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

  // Keep the original framing if it fits. Otherwise balance opposing edges
  // by panning, then move back only as far as the tightest pair requires.
  const near = nearest + view.near * 1.01;
  if (Math.max(left, right, top, bottom, near) > 0) {
    const retreat = Math.max(0, (left + right) / 2, (top + bottom) / 2, near);
    view.translateX((right - left) / (2 * scaleX));
    view.translateY((top - bottom) / (2 * scaleY));
    view.translateZ(retreat);
    farthest -= retreat;
    view.updateMatrixWorld();
  }
  if (-farthest >= view.far) {
    view.far = -farthest * 1.01;
    view.updateProjectionMatrix();
  }
  return view;
}
