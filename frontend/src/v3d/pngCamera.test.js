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

function checkFrame(parts, camera, size) {
  const limit = 1 - 32 / size;
  parts.traverseVisible(mesh => {
    if (!mesh.isMesh) return;
    const positions = mesh.geometry.getAttribute('position');
    for (let i = 0; i < positions.count; i++) {
      const point = new Vector3().fromBufferAttribute(positions, i)
        .applyMatrix4(mesh.matrixWorld).project(camera);
      expect(Math.abs(point.x)).toBeLessThanOrEqual(limit + 1e-8);
      expect(Math.abs(point.y)).toBeLessThanOrEqual(limit + 1e-8);
      expect(Math.abs(point.z)).toBeLessThan(1);
    }
  });
}

describe('cameraForPNG', () => {
  it.each([1024, 2048, 4096])('fits all parts at %i px independently of screen, zoom and pan', size => {
    const parts = modelParts();
    const camera = new PerspectiveCamera(32, 0.48, 1, 80);
    camera.zoom = 2;
    camera.rotation.set(-0.15, 0.6, 0.33);
    camera.position.set(2, 1, 4);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    const before = camera.clone();
    const view = cameraForPNG(camera, parts, size);
    expect(view.aspect).toBe(1);
    expect(view.quaternion.toArray()).toEqual(camera.quaternion.toArray());
    expect(camera.matrixWorld).toEqual(before.matrixWorld);
    expect(camera.projectionMatrix).toEqual(before.projectionMatrix);
    expect(camera.position).toEqual(before.position);
    checkFrame(parts, view, size);

    camera.translateX(400);
    camera.translateY(-150);
    camera.aspect = 2.4;
    camera.zoom = 0.05;
    camera.translateZ(3000);
    camera.updateProjectionMatrix();
    const panned = cameraForPNG(camera, parts, size);
    checkFrame(parts, panned, size);
    expect(panned.projectionMatrix).toEqual(view.projectionMatrix);
    expect(panned.position.distanceTo(view.position)).toBeLessThan(1e-8);
  });

  it('keeps the same perspective across resolutions and ignores hidden geometry', () => {
    const parts = modelParts();
    const hidden = new Mesh(new BoxGeometry(2000, 2000, 2000));
    hidden.visible = false;

    const camera = new PerspectiveCamera(50, 1.5, 1, 10000);
    camera.position.set(12, 8, 340);
    camera.lookAt(0, 0, 0);
    const view = cameraForPNG(camera, parts, 1024);
    parts.add(hidden);
    const large = cameraForPNG(camera, parts, 4096);
    expect(view.position).toEqual(large.position);
    expect(view.zoom).toBe(992 / 1024);
    expect(large.zoom).toBe(4064 / 4096);
    checkFrame(parts, view, 1024);
    checkFrame(parts, large, 4096);
  });

  it('retains both ends of a narrow part crossing the near and far planes', () => {
    const parts = new Group().add(new Mesh(new BoxGeometry(0.1, 0.1, 100)));
    const camera = new PerspectiveCamera(50, 1, 1, 60);
    checkFrame(parts, cameraForPNG(camera, parts, 2048), 2048);
  });
});
