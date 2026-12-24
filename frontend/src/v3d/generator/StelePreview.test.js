import { describe, expect, it, vi } from 'vitest';
import { Box3, Color, Group, Scene, Vector3 } from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Box } from '@/v3d/box';
import { createStele, defaultSteleSettings, standDimensions } from './SteleGenerator';
import { StelePreview, updatePrintFrame } from './StelePreview';

function printBox(settings) {
  const box = new Box({ scene: new Scene(), sceneGraphRoot: new Group(), grid: new Group() });
  box.scene.add(box.sceneGraphRoot, box.grid);
  box.renderer = { render: vi.fn() };
  box.controls = new OrbitControls(box.createCamera(480, 320));
  const { body, stand } = createStele(settings);
  box.replaceModelNodes({ backing: body, base: stand });
  box.placeAndFocusModel();
  return box;
}

describe('StelePreview', () => {
  it.each([0.6, 3, 7.25])('fits the tab into a %s mm stand without moving the print parts', standDepth => {
    const settings = { ...defaultSteleSettings(), standDepth, depth: 4.5 };
    settings.left.active = false;
    settings.keychain.mirror = true;
    const box = printBox(settings);
    const { backing, base } = box.getNodes();
    const before = [backing, base].map(part => part.matrixWorld.clone());
    const preview = new StelePreview(box);
    preview.show(settings);
    const [body, stand] = preview.parts.children;
    expect(body.children).toHaveLength(backing.children.length);
    expect(body.position.toArray()).toEqual([0, 0, 0]);
    const foot = new Box3().setFromObject(stand, true);
    expect(foot.max.y).toBeCloseTo(0);
    expect(foot.min.y).toBeCloseTo(-standDepth);
    expect(foot.getCenter(new Vector3()).z).toBeCloseTo(settings.depth / 2);
    const plate = new Box3().setFromObject(body.children[0], true);
    expect(plate.min.y).toBeLessThan(0);
    expect(plate.min.y).toBeGreaterThanOrEqual(-standDepth + standDimensions(settings).clearance - 1e-5);
    expect(box.sceneGraphRoot.children).toEqual([backing, base]);
    box.sceneGraphRoot.updateMatrixWorld(true);
    expect([backing.matrixWorld, base.matrixWorld]).toEqual(before);
  });

  it('frames both print parts after resizing the stele in assembly view', () => {
    const settings = defaultSteleSettings();
    const box = printBox(settings);
    const frame = updatePrintFrame(box);
    const preview = new StelePreview(box);
    preview.show(settings);
    settings.height = 70;
    const { body, stand } = createStele(settings);
    box.replaceModelNodes({ backing: body, base: stand });
    updatePrintFrame(box, frame);
    preview.show(settings);
    const bounds = new Box3().setFromObject(box.sceneGraphRoot);
    // Keep the print framing ready for switching back from the assembled view.
    box.camera.updateMatrixWorld();
    for (const corner of [bounds.min, bounds.max]) {
      const point = corner.clone().project(box.camera);
      expect(Math.abs(point.x)).toBeLessThan(1);
      expect(Math.abs(point.y)).toBeLessThan(1);
    }
    preview.hide();
    expect(box.controls.target.distanceTo(bounds.getCenter(new Vector3()))).toBeLessThan(1e-6);
  });

  function setupCapture(box) {
    const context = {
      drawImage: vi.fn(),
      getImageData: (_x, _y, width, height) => {
        const data = new Uint8ClampedArray(width * height * 4);
        data[3] = data[data.length - 1] = 255;
        return { data };
      },
    };
    const ownerDocument = {
      createElement: () => ({ ownerDocument, getContext: () => context, toDataURL: () => 'data:image/png;base64,test' }),
    };
    Object.assign(box.renderer, {
      getPixelRatio: () => 2,
      getSize: target => target.set(480, 320),
      setDrawingBufferSize: vi.fn(),
      domElement: { ownerDocument },
    });
    return context;
  }

  it.each([[2048, undefined], [1024, 1024], [4096, 4096]])('renders the active angle at %i px and restores the live view', (size, requested) => {
    const settings = defaultSteleSettings();
    const box = printBox(settings);
    const preview = new StelePreview(box);
    const ctx = setupCapture(box);
    preview.show(settings);
    preview.camera.position.set(12, 30, 60);
    box.controls.update();
    for (const view of [preview, box]) {
      if (view === box) preview.hide();
      const offsets = [];
      box.renderer.render.mockImplementation((scene, camera) => {
        expect(scene).toBe(view.scene);
        if (camera === view.camera) return;
        expect(camera.quaternion.toArray()).toEqual(view.camera.quaternion.toArray());
        expect(camera.view.fullWidth).toBe(size);
        expect(camera.view.fullHeight).toBe(size);
        offsets.push([camera.view.offsetX, camera.view.offsetY]);
      });
      ctx.drawImage.mockClear();
      box.renderer.setDrawingBufferSize.mockClear();
      expect(box.capturePNG(requested)).toBe('data:image/png;base64,test');
      const tiles = size === 4096 ? [[0, 0], [2048, 0], [0, 2048], [2048, 2048]] : [[0, 0]];
      const tile = Math.min(size, 2048);
      expect(box.renderer.setDrawingBufferSize).toHaveBeenNthCalledWith(1, tile, tile, 1);
      expect(offsets).toEqual(tiles);
      expect(ctx.drawImage.mock.calls.slice(0, tiles.length).map(call => call.slice(1))).toEqual(tiles);
      expect(box.renderer.setDrawingBufferSize).toHaveBeenLastCalledWith(480, 320, 2);
      expect(box.renderer.render).toHaveBeenLastCalledWith(view.scene, view.camera);
    }
  });

  it('exports only the model and restores the active bed even on a failed capture', () => {
    const settings = defaultSteleSettings();
    const box = printBox(settings);
    const background = new Color(0xebeaff);
    box.scene.background = background;
    const preview = new StelePreview(box);
    const ctx = setupCapture(box);
    preview.show(settings);
    for (const view of [preview, box]) {
      if (view === box) preview.hide();
      const frames = [];
      box.renderer.render.mockImplementation((scene, camera) => {
        expect(scene).toBe(view.scene);
        if (scene.background === null) expect(camera.quaternion.toArray()).toEqual(view.camera.quaternion.toArray());
        else expect(camera).toBe(view.camera);
        frames.push([scene.background, view.grid.visible]);
      });
      box.capturePNG();
      expect(frames).toEqual([[null, false], [background, true]]);
      ctx.drawImage.mockImplementationOnce(() => { throw new Error('PNG failed'); });
      view.grid.visible = false;
      expect(() => box.capturePNG(4096)).toThrow('PNG failed');
      expect(view.scene.background).toBe(background);
      expect(view.grid.visible).toBe(false);
      expect(box.renderer.setDrawingBufferSize).toHaveBeenLastCalledWith(480, 320, 2);
      expect(box.renderer.render).toHaveBeenLastCalledWith(view.scene, view.camera);
    }
  });

  it('keeps the orbit while editing and restores the original print camera and target', () => {
    const settings = defaultSteleSettings();
    const box = printBox(settings);
    const position = box.camera.position.clone();
    const target = box.controls.target.clone();
    const preview = new StelePreview(box);
    preview.show(settings);
    box.render();
    expect(box.renderer.render).toHaveBeenLastCalledWith(preview.scene, preview.camera);
    const direction = new Vector3(1, 0.4, 0.2).normalize();
    box.controls.object.position.copy(box.controls.target).addScaledVector(direction, 100);
    box.controls.update();
    settings.standDepth = 8;
    const { body, stand } = createStele(settings);
    box.replaceModelNodes({ backing: body, base: stand });
    preview.show(settings);
    expect(preview.parts.children[1].position.y).toBe(-8);
    expect(preview.camera.position.clone().sub(box.controls.target).normalize().distanceTo(direction)).toBeLessThan(1e-6);
    preview.hide();
    box.render();
    expect(box.renderer.render).toHaveBeenLastCalledWith(box.scene, box.camera);
    expect(box.controls.object).toBe(box.camera);
    expect(box.controls.target.distanceTo(target)).toBeLessThan(1e-6);
    expect(box.camera.position.distanceTo(position)).toBeLessThan(1e-6);
  });
});
