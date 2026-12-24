<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { AmbientLight, Box3, Vector3, type Object3D } from 'three';
import qrcode from 'qrcode';
import { V3DFacade } from '@/v3d/V3DFacade';
import GRZGenerator from '@/v3d/generator/GRZGenerator';
import { demoSettings } from '@/components/example/demoModels';
import { makeWhistle } from '@/features/keychain-calculator/whistle';
import phone from '@/data/keychain-phone-preview.json';
import address from '@/data/keychain-address-preview.json';
import qr from '@/data/keychain-qr-preview.json';
import windshield from '@/data/keychain-windshield-preview.json';
import callsign from '@/data/keychain-callsign-preview.json';
import pet from '@/data/keychain-pet-preview.json';
import child from '@/data/keychain-child-preview.json';

const props = defineProps<{ slug: string; label: string; paused: boolean; index: number }>();
const configs = { phone, address, qr, windshield, callsign, pet, child };
const container = ref<HTMLElement | null>(null);
const loading = ref(true);
const failed = ref(false);
const facade = new V3DFacade({ debug: false });
const size = new Vector3();
const layers: { node: Object3D; z: number }[] = [];
let observer: IntersectionObserver;
let resize: ResizeObserver;
let frame = 0;
let last = 0;
let elapsed = 0;
let visible = false;
let ready = false;
let started = false;
let disposed = false;
let dragging = false;

function pose(seconds: number, assemble: boolean) {
  const root = facade.getBox().sceneGraphRoot;
  const offset = props.index * 1.8;
  const direction = props.index % 2 ? -1 : 1;
  const swing = Math.sin(offset + seconds * 0.86);
  const yaw = props.slug === 'whistle' ? -0.82 : -0.18 * direction;
  root.rotation.set(0.38 + Math.sin(offset + seconds) * 0.11, yaw + swing * 0.23,
    direction * (0.12 + swing * 0.04), 'ZYX');
  // Offset each card's assembly. The base stays in view while the raised parts settle.
  const phase = (seconds + props.index * 1.2) % 10;
  layers.forEach(({ node, z }, i) => {
    const t = (phase - 1 - i * 0.14) / 1.15;
    const lift = assemble && t > 0 && t < 1 ? Math.sin(Math.PI * t) ** 2 : 0;
    node.position.z = z + lift * Math.min(size.x, size.y) * 0.22;
  });
  facade.render();
}

function tick(time: number) {
  if (!last || time - last >= 1000 / 30 - 1) {
    if (last) elapsed += Math.min(time - last, 100) / 1000;
    last = time;
    pose(elapsed, true);
  }
  frame = requestAnimationFrame(tick);
}

function syncMotion() {
  cancelAnimationFrame(frame);
  last = 0;
  if (!ready || !visible || document.hidden || dragging) return;
  if (props.paused) pose(elapsed, false);
  else frame = requestAnimationFrame(tick);
}

function fit() {
  if (!container.value || !ready) return;
  const { clientWidth: w, clientHeight: h } = container.value;
  if (!w || !h) return;
  facade.setSize(w, h);
  const { camera, controls } = facade.getBox();
  // Reserve room for the roll and thickness, including the whistle mouthpiece.
  const span = Math.max(
    (size.x + 0.16 * size.y + 0.4 * size.z) / camera.aspect,
    size.y + 0.16 * size.x + 0.52 * size.z,
  );
  const distance = span * 0.58 / Math.tan(camera.fov * Math.PI / 360) + size.z / 2;
  camera.position.normalize().multiplyScalar(distance);
  controls.update();
  pose(elapsed, !props.paused);
}

async function start() {
  started = true;
  try {
    facade.initialize(container.value!);
    const box = facade.getBox();
    box.grid.visible = false;
    box.scene.background = null;
    box.renderer.setClearColor(0, 0);
    box.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    box.scene.add(new AmbientLight(0xffffff, 0.72));
    box.controls.enablePan = false;
    box.controls.enableZoom = false;
    box.camera.fov = 20;
    if (props.slug === 'grz') {
      box.replaceModelNodes(new GRZGenerator(demoSettings('grz')).generate());
    } else if (props.slug === 'whistle') {
      box.replaceModelNodes(makeWhistle());
    } else {
      const config = structuredClone(configs[props.slug as keyof typeof configs]);
      if (config.code.active) {
        facade.setQRCodeBitMask(qrcode.create(config.content, {
          errorCorrectionLevel: config.code.errorCorrectionLevel,
        }).modules.data);
      }
      await facade.generateModel(config);
      if (disposed) return;
    }
    const root = box.sceneGraphRoot;
    root.position.set(0, 0, 0);
    const nodes = box.getNodes();
    if (nodes.keychain) nodes.keychain.position.z -= 0.1;
    const bounds = new Box3().setFromObject(root, true);
    if (bounds.isEmpty()) throw new Error('Empty keychain');
    const center = bounds.getCenter(new Vector3());
    bounds.getSize(size);
    for (const node of root.children) {
      node.position.sub(center);
      if (node !== nodes.base && node !== nodes.body) layers.push({ node, z: node.position.z });
    }
    box.controls.target.set(0, 0, 0);
    box.camera.position.set(0, 0, 100);
    box.controls.addEventListener('change', () => facade.render());
    box.controls.addEventListener('start', () => { dragging = true; syncMotion(); });
    box.controls.addEventListener('end', () => { dragging = false; syncMotion(); });
    ready = true;
    fit();
    resize = new ResizeObserver(fit);
    resize.observe(container.value!);
    syncMotion();
  } catch (error) {
    if (disposed) return;
    ready = false;
    facade.dispose();
    failed.value = true;
    console.error('Keychain preview init failed:', error);
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible && !started) void start();
    else syncMotion();
  });
  observer.observe(container.value!);
  document.addEventListener('visibilitychange', syncMotion);
});
watch(() => props.paused, syncMotion);
onBeforeUnmount(() => {
  disposed = true;
  ready = false;
  observer.disconnect();
  resize?.disconnect();
  document.removeEventListener('visibilitychange', syncMotion);
  cancelAnimationFrame(frame);
  facade.dispose();
});
</script>

<template lang="pug">
.keychain-preview-3d(ref="container" role="img" :aria-label="label")
  slot(v-if="failed")
  i.fa.fa-cube(v-else-if="loading" aria-hidden="true")
</template>

<style scoped>
.keychain-preview-3d {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  color: var(--accent);
  overflow: hidden;
  cursor: grab;
}
.keychain-preview-3d:active { cursor: grabbing; }
.keychain-preview-3d :deep(canvas) {
  position: absolute;
  inset: 0;
  width: 100% !important;
  height: 100% !important;
  touch-action: pan-y !important;
  filter: drop-shadow(0 8px 6px color-mix(in srgb, var(--tone) 28%, transparent));
}
</style>
