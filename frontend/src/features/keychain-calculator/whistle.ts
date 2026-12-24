import { ExtrudeGeometry, Group, Mesh, MeshStandardMaterial, Path, Shape, TorusGeometry } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export function defaultWhistleSettings() {
  return { scale: 100, bodyColor: '#4b37b0', trimColor: '#ff9342' };
}

// The two windways run along X. Extrude a capsule with two real openings so
// the mouthpiece remains hollow as the visitor turns the preview.
export function makeWhistle(settings = defaultWhistleSettings()) {
  const shell = new MeshStandardMaterial({ color: settings.bodyColor, roughness: 0.48 });
  const trim = new MeshStandardMaterial({ color: settings.trimColor, roughness: 0.52 });
  const body = new Group();
  const housing = new Mesh(new RoundedBoxGeometry(44, 22, 12, 6, 6), shell);
  body.add(housing);
  const loop = new Mesh(new TorusGeometry(4.5, 1.65, 14, 40), trim);
  loop.position.x = -23;
  body.add(loop);

  const face = new Shape();
  face.absarc(0, -5, 5.5, Math.PI, 2 * Math.PI, false);
  face.absarc(0, 5, 5.5, 0, Math.PI, false);
  face.closePath();
  for (const y of [-5, 5]) {
    const hole = new Path();
    hole.absarc(0, y, 3.8, 0, Math.PI * 2, true);
    face.holes.push(hole);
  }
  const tip = new Mesh(new ExtrudeGeometry(face, {
    depth: 12, bevelThickness: 0.45, bevelSize: 0.35, bevelSegments: 3, curveSegments: 24,
  }), [trim, shell]);
  tip.rotation.y = Math.PI / 2;
  tip.position.x = 18;
  const vents = new Group();
  for (const y of [-4.6, 4.6]) {
    const slot = new Mesh(new RoundedBoxGeometry(5, 6.4, 1, 2, 0.4), trim);
    slot.position.set(12, y, 5.85);
    vents.add(slot);
  }
  const scale = settings.scale / 100;
  for (const part of [body, tip, vents]) {
    part.position.multiplyScalar(scale);
    part.scale.setScalar(scale);
  }
  return { body, tip, vents };
}
