import { describe, expect, it } from 'vitest';
import { BoxGeometry, Group, Mesh, PerspectiveCamera, Vector3 } from 'three';
import { cameraForPNG } from './pngCamera';

function modelParts() {
  const parts = new Group();
  const body = new Mesh(new BoxGeometry(85, 32, 4));
  const stand = new Mesh(new BoxGeometry(121, 5, 37));
  stand.position.set(12, -18, 3);
  const group = new Group().add(body, stand);
  group.rotation.set(0.9, 0.2, 0.4);
  return parts.add(group);
}

function checkFrame(parts, camera) {
  parts.traverseVisible(mesh => {
    if (!mesh.isMesh) return;
    const positions = mesh.geometry.getAttribute('position');
    for (let i = 0; i < positions.count; i++) {
      const point = new Vector3().fromBufferAttribute(positions, i)
        .applyMatrix4(mesh.matrixWorld).project(camera);
      expect(Math.abs(point.x)).toBeLessThan(0.99);
      expect(Math.abs(point.y)).toBeLessThan(0.99);
      expect(Math.abs(point.z)).toBeLessThan(1);
    }
  });
}

describe('cameraForPNG', () => {
  it.each([0.48, 1, 2.4])('fits all parts at extreme zoom and pan for aspect %s', aspect => {
    const parts = modelParts();
    const camera = new PerspectiveCamera(32, 1, 1, 80);
    camera.zoom = 2;
    camera.rotation.set(-0.15, 0.6, 0.33);
    camera.position.set(2, 1, 4);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    const before = camera.clone();
    const view = cameraForPNG(camera, parts, aspect);
    expect(view.aspect).toBe(aspect);
    expect(view.quaternion.toArray()).toEqual(camera.quaternion.toArray());
    expect(camera.matrixWorld).toEqual(before.matrixWorld);
    expect(camera.projectionMatrix).toEqual(before.projectionMatrix);
    expect(camera.position).toEqual(before.position);
    checkFrame(parts, view);

    camera.translateX(400);
    camera.translateY(-150);
    const panned = cameraForPNG(camera, parts, aspect);
    checkFrame(parts, panned);
    expect(panned.position.distanceTo(view.position)).toBeLessThan(1e-8);
  });

  it('keeps an already visible model at the same scale and ignores hidden geometry', () => {
    const parts = modelParts();
    const hidden = new Mesh(new BoxGeometry(2000, 2000, 2000));
    hidden.visible = false;
    parts.add(hidden);
    const camera = new PerspectiveCamera(50, 1.5, 1, 10000);
    camera.position.set(12, 8, 340);
    camera.lookAt(0, 0, 0);
    const view = cameraForPNG(camera, parts, camera.aspect);
    expect(view.position).toEqual(camera.position);
    expect(view.projectionMatrix).toEqual(camera.projectionMatrix);
    checkFrame(parts, view);
  });

  it('retains both ends of a narrow part crossing the near and far planes', () => {
    const parts = new Group().add(new Mesh(new BoxGeometry(0.1, 0.1, 100)));
    const camera = new PerspectiveCamera(50, 1, 1, 60);
    checkFrame(parts, cameraForPNG(camera, parts, 1));
  });
});
