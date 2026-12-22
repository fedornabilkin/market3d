<script>
import { markRaw } from 'vue'
import * as THREE from 'three'
import { V3DFacade } from '@/v3d/V3DFacade'
import GRZGenerator from '@/v3d/generator/GRZGenerator'
import BrailleGenerator from '@/v3d/generator/BrailleGenerator'
import CoasterGenerator from '@/v3d/generator/CoasterGenerator'
import NameTagGenerator from '@/v3d/generator/NameTagGenerator'
import qrcode from 'qrcode'
import { createCode128Pattern } from '@/service/barcode/code128'
import { demoSettings, createSteleDemo } from './demoModels'

const keyDemoSettings = () => ({
  base: { active: true, offsetX: 0, offsetY: 0, offsetZ: 0, color: '#ffe19f', depth: 3, width: 70, height: 18, shape: 'roundedRectangle', cornerRadius: 5 },
  border: { active: true, offsetX: 0, offsetY: 0, offsetZ: 0, color: '#b13d70', depth: 1, width: 1 },
  code: { active: false, offsetX: 0, offsetY: 0, offsetZ: 0, color: null, depth: 1, margin: 2, cityMode: false, depthMax: 2, errorCorrectionLevel: 'H', emptyCenter: true, invert: false, block: { ratio: 100, cityMode: false, depth: 2, shape: 'classic' }, preview: { htmlId: 'qr-image-preview-example', src: '' } },
  text: { active: true, offsetX: 6, offsetY: 0, offsetZ: 0, color: '#653370', depth: 1, height: 10, message: 'VSQR.RU', placement: 'center', align: 'center', margin: 1, size: 8 },
  icon: {
    name: 'heart', active: true, offsetX: -26, offsetY: 0.5, offsetZ: 0,
    color: '#f0446a', ratio: 16, inverted: false,
    src: '<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false" data-prefix="fas" data-icon="heart" class="svg-inline--fa fa-heart fa-w-16" role="img" viewBox="0 0 512 512"><path fill="currentColor" d="M462.3 62.6C407.5 15.9 326 24.3 275.7 76.2L256 96.5l-19.7-20.3C186.1 24.3 104.5 15.9 49.7 62.6c-62.8 53.6-66.1 149.8-9.9 207.9l193.5 199.8c12.5 12.9 32.8 12.9 45.3 0l193.5-199.8c56.3-58.1 53-154.3-9.8-207.9z"/></svg>',
    srcCustom: '', htmlId: 'icon-preview-example', temp: {},
  },
  keychain: { active: true, offsetX: 0, offsetY: 0, offsetZ: 0, color: '#eb6684', height: 3, placement: 'left', holeDiameter: 8, borderWidth: 5, mirror: false },
  magnet: { active: false, offsetX: 0, offsetY: 0, offsetZ: 0.6, color: null, depth: 1, shape: 'round', size: 10, count: 1, gap: 1, hidden: false },
  content: 'vsqr.ru',
  wifi: { ssid: '', password: '', security: 'WPA', hidden: false },
  email: { recipient: '', subject: '', body: '' },
  contact: { firstName: '', lastName: '', organization: '', role: '', cell: '', phone: '', fax: '', email: '', street: '', postcode: '', city: '', state: '', country: '', website: '' },
  sms: { recipient: '', message: '' },
  activeTabIndex: 0,
})

const PHASES = [
  {
    kind: 'qr',
    dropAxis: 'y',
    dropKeys: ['qr', 'icon', 'text', 'border', 'keychain'],
    cam: { pitch: 13, yaw: -12, radius: 130 },
    flair: {},
  },
  {
    kind: 'stele', create: createSteleDemo,
    dropAxis: 'y',
    dropKeys: ['frame', 'heart', 'left', 'right'],
    cam: { pitch: -11, yaw: -16, radius: 52 },
  },
  {
    kind: 'key',
    dropAxis: 'z',
    dropKeys: ['icon', 'text', 'border', 'keychain'],
    cam: { pitch: 35, yaw: -15, radius: 115 },
    flair: { meshSpin: { keys: ['icon'], axis: 'z', turns: 1 } },
  },
  {
    kind: 'grz', create: cfg => new GRZGenerator(cfg).generate(),
    dropAxis: 'y',
    dropKeys: ['separator', 'regNumber', 'regionCode', 'rusLabel', 'flag', 'border', 'keychain'],
    cam: { pitch: 18, yaw: 22, radius: 100 },
    flair: { meshSpin: { keys: ['flag'], axis: 'y', turns: 0.5 } },
  },
  {
    kind: 'barcode',
    dropAxis: 'z',
    dropKeys: ['border', 'barcode', 'text'],
    cam: { pitch: 22, yaw: 16, radius: 104 },
  },
  {
    kind: 'braille', create: cfg => new BrailleGenerator(cfg).generate(),
    dropAxis: 'z',
    dropKeys: ['braille', 'plainText', 'keychain'],
    cam: { pitch: 50, yaw: 0, radius: 60 },
    flair: { rootSpin: { axis: 'z', turns: 0.25 } },
  },
  {
    kind: 'coaster', create: cfg => new CoasterGenerator(cfg).generate(),
    dropAxis: 'z',
    dropKeys: ['rings', 'text', 'icon'],
    cam: { pitch: 28, yaw: -28, radius: 180 },
    flair: { rootSpin: { axis: 'z', turns: 0.5 } },
  },
  {
    kind: 'nametag', create: cfg => new NameTagGenerator(cfg.nametag).generate(),
    dropAxis: 'z',
    dropKeys: ['letters', 'keychain'],
    cam: { pitch: 42, yaw: 28, radius: 140 },
    flair: { meshSpin: { keys: ['letters'], axis: 'z', turns: 1 } },
  },
]

const DROP_HEIGHT = 60
const DROP_DURATION = 520
const DROP_STAGGER = 380
const HOLD_AFTER_DROP = 2400
const HIDE_DURATION = 500
const HIDE_STAGGER = 90
const HIDE_DISTANCE = 140
const CAM_TRANSITION = 1000
const PAUSE_BETWEEN = 220

function easeOutBounce(x) {
  const n1 = 7.5625
  const d1 = 2.75
  if (x < 1 / d1) return n1 * x * x
  if (x < 2 / d1) { x -= 1.5 / d1; return n1 * x * x + 0.75 }
  if (x < 2.5 / d1) { x -= 2.25 / d1; return n1 * x * x + 0.9375 }
  x -= 2.625 / d1
  return n1 * x * x + 0.984375
}
function easeInCubic(x) { return x * x * x }
function easeInOutCubic(x) { return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2 }

export default {
  name: 'AnimationScene',
  props: {
    model: { type: String, validator: value => PHASES.some(p => p.kind === value) },
  },
  data() {
    return {
      v3dFacade: markRaw(new V3DFacade({ debug: false })),
      failed: false,
      currentModel: PHASES[0].kind,
    }
  },
  mounted() {
    this._observer = new IntersectionObserver(([entry]) => {
      this._visible = entry.isIntersecting
      if (!this._visible || this.failed) return
      if (!this._running) this.startScene()
      else this.startRenderLoop()
    })
    this._observer.observe(this.$refs.container)
  },
  beforeUnmount() {
    this._observer.disconnect()
    this._resize?.disconnect()
    this._running = false
    cancelAnimationFrame(this._rafId)
    this._tasks?.forEach(t => t.resolve())
    clearTimeout(this._sleepTimer)
    this.v3dFacade.dispose()
  },
  methods: {
    async startScene() {
      this._running = true
      this._tasks = []
      const container = this.$refs.container
      try {
        this.v3dFacade.initialize(container)
        const box = this.v3dFacade.getBox()
        box.controls.enabled = false
        box.grid.visible = false
        box.scene.background = null
        box.renderer.setClearColor(0, 0)
        box.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))
        box.scene.add(new THREE.AmbientLight(0xffffff, 0.55))
        this._resize = new ResizeObserver(this.onResize)
        this._resize.observe(container)
        const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        if (this.model || still) {
          const phase = PHASES.find(p => p.kind === this.model) || PHASES[0]
          await this.buildPhase(phase)
          if (!this._running) return
          // A longer lens keeps the near end of a tilted sign inside its card.
          box.camera.fov = 16
          this._example = phase
          this.onResize()
          if (!still) await this.repeatExample(phase)
        } else {
          await this.runSequence()
        }
      } catch (e) {
        if (!this._running) return
        console.error('AnimationScene init failed:', e)
        this.failed = true
        this._running = false
        this._resize?.disconnect()
      }
    },
    onResize() {
      const c = this.$refs.container
      if (!c || !this._running || !c.clientWidth || !c.clientHeight) return
      this.v3dFacade.setSize(c.clientWidth, c.clientHeight)
      if (this._example) {
        const { pitch, yaw } = this._example.cam
        const camera = this.v3dFacade.getBox().camera
        const { x, y, z } = this._modelSize
        const span = Math.max(x / camera.aspect, y)
        const distance = span * 0.61 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
        this.setCameraOrbit(pitch, yaw, distance + z)
      }
      this.v3dFacade.render()
    },
    async repeatExample(phase) {
      // Stagger the cards and reuse their geometry for each assembly.
      await this.sleep(PHASES.indexOf(phase) * DROP_STAGGER)
      while (this._running) {
        await this.sleep(HOLD_AFTER_DROP)
        if (!this._running) return
        await this.hideMeshes(phase)
        if (!this._running) return
        await this.dropPhase(phase)
      }
    },
    startRenderLoop() {
      if (!this._running || !this._visible || this._rafId || !this._tasks.length) return
      this._rafId = requestAnimationFrame(t => {
        this._rafId = null
        if (!this._running || !this._visible) return
        this.updateTasks(t)
        this.updateCamera(t)
        this.v3dFacade.render()
        this.startRenderLoop()
      })
    },
    updateTasks(t) {
      if (!this._tasks.length) return
      const still = []
      for (const task of this._tasks) {
        const keep = task.step(t)
        if (keep) still.push(task)
        else task.resolve()
      }
      this._tasks = still
    },
    updateCamera(t) {
      const cs = this._camState
      if (!cs) return
      const u = Math.min(1, (t - cs.startTime) / cs.duration)
      const e = easeInOutCubic(u)
      const pitch = cs.fromPitch + (cs.toPitch - cs.fromPitch) * e
      const yaw = cs.fromYaw + (cs.toYaw - cs.fromYaw) * e
      const radius = cs.fromRadius + (cs.toRadius - cs.fromRadius) * e
      this.setCameraOrbit(pitch, yaw, radius)
    },
    setCameraOrbit(pitchDeg, yawDeg, radius) {
      const box = this.v3dFacade.getBox()
      if (!box || !box.camera) return
      const p = (pitchDeg * Math.PI) / 180
      const y = (yawDeg * Math.PI) / 180
      const tx = this._modelCenter ? this._modelCenter.x : 0
      const ty = this._modelCenter ? this._modelCenter.y : 0
      const tz = this._modelCenter ? this._modelCenter.z : 0
      box.camera.position.set(
        tx + radius * Math.cos(p) * Math.sin(y),
        ty - radius * Math.sin(p),
        tz + radius * Math.cos(p) * Math.cos(y),
      )
      box.camera.lookAt(tx, ty, tz)
      if (box.controls) {
        box.controls.target.set(tx, ty, tz)
      }
    },
    startCameraTo(target, duration) {
      const from = this._camState
        ? { p: this._camState.toPitch, y: this._camState.toYaw, r: this._camState.toRadius }
        : { p: 0, y: 0, r: 300 }
      this._camState = {
        fromPitch: from.p, fromYaw: from.y, fromRadius: from.r,
        toPitch: target.pitch, toYaw: target.yaw, toRadius: target.radius,
        startTime: performance.now(), duration,
      }
    },
    setCameraImmediate(target) {
      this._camState = {
        fromPitch: target.pitch, fromYaw: target.yaw, fromRadius: target.radius,
        toPitch: target.pitch, toYaw: target.yaw, toRadius: target.radius,
        startTime: performance.now(), duration: 1,
      }
      this.setCameraOrbit(target.pitch, target.yaw, target.radius)
    },
    finalizePlacement() {
      const box = this.v3dFacade.getBox()
      const root = box.sceneGraphRoot
      if (!root) return
      // The loop overlaps the plate. Keep coplanar faces from flickering.
      const tab = box.getNodes().keychain
      if (tab) tab.position.z -= 0.05
      root.position.set(0, 0, 0)
      root.rotation.set(0, 0, 0)
      root.updateMatrixWorld(true)
      const bbox = new THREE.Box3().setFromObject(root)
      if (!isFinite(bbox.min.x) || bbox.isEmpty()) return
      root.position.set(-bbox.min.x, -bbox.min.y, -bbox.min.z)
      root.updateMatrixWorld(true)
      const shifted = new THREE.Box3().setFromObject(root)
      this._modelCenter = shifted.getCenter(new THREE.Vector3())
      this._modelSize = shifted.getSize(new THREE.Vector3())
      if (this._camState) {
        const cs = this._camState
        this.setCameraOrbit(cs.toPitch, cs.toYaw, cs.toRadius)
      }
    },
    async runSequence() {
      this.setCameraImmediate(PHASES[0].cam)
      let idx = 0
      let prev = null
      while (this._running) {
        const phase = PHASES[idx]
        if (prev) {
          this.startCameraTo(phase.cam, CAM_TRANSITION)
          await this.hideMeshes(prev)
          if (!this._running) break
          await this.sleep(PAUSE_BETWEEN)
          if (!this._running) break
        }
        await this.buildPhase(phase)
        if (!this._running) break
        await this.dropPhase(phase)
        if (!this._running) break
        await this.holdPhase(phase)
        if (!this._running) break
        prev = phase
        idx = (idx + 1) % PHASES.length
      }
    },
    async buildPhase(phase) {
      const cfg = phase.kind === 'key' ? keyDemoSettings() : demoSettings(phase.kind)
      if (phase.create) {
        this.v3dFacade.getBox().replaceModelNodes(phase.create(cfg))
      } else {
        const qr = cfg.code?.active && qrcode.create(cfg.content, { errorCorrectionLevel: cfg.code.errorCorrectionLevel })
        this.v3dFacade.setQRCodeBitMask(qr ? qr.modules.data : null)
        this.v3dFacade.setBarcodePattern(cfg.barcode?.active ? createCode128Pattern(cfg.barcode.content) : null)
        await this.v3dFacade.generateModel(cfg)
      }
      if (!this._running) return
      this.currentModel = phase.kind
      this.finalizePlacement()
    },
    dropPhase(phase) {
      return new Promise((resolve) => {
        const nodes = this.v3dFacade.getBox().getNodes()
        const order = phase.dropKeys.filter(k => !!nodes[k])
        const axis = phase.dropAxis
        const origP = {}
        const origRot = {}
        for (const k of order) {
          const n = nodes[k]
          origP[k] = n.position[axis]
          n.visible = false
          n.position[axis] = origP[k] + DROP_HEIGHT
        }
        const spin = phase.flair && phase.flair.meshSpin
        if (spin) {
          for (const k of spin.keys) {
            if (nodes[k]) origRot[k] = nodes[k].rotation[spin.axis]
          }
        }
        const startTime = performance.now()
        this._tasks.push({
          step: (t) => {
            let allDone = true
            order.forEach((k, i) => {
              const n = nodes[k]
              const s = startTime + i * DROP_STAGGER
              if (t < s) { allDone = false; return }
              n.visible = true
              const u = Math.min(1, (t - s) / DROP_DURATION)
              if (u < 1) allDone = false
              const e = easeOutBounce(u)
              n.position[axis] = origP[k] + DROP_HEIGHT * (1 - e)
              if (spin && spin.keys.includes(k)) {
                n.rotation[spin.axis] = origRot[k] + (1 - u) * spin.turns * Math.PI * 2
              }
            })
            return !allDone
          },
          resolve,
        })
        this.startRenderLoop()
      })
    },
    holdPhase(phase) {
      return new Promise((resolve) => {
        const box = this.v3dFacade.getBox()
        const root = box.sceneGraphRoot
        const rootSpin = phase.flair && phase.flair.rootSpin
        const origRootRot = rootSpin ? root.rotation[rootSpin.axis] : 0
        const startTime = performance.now()
        this._tasks.push({
          step: (t) => {
            const dt = t - startTime
            if (rootSpin) {
              const u = Math.min(1, dt / HOLD_AFTER_DROP)
              root.rotation[rootSpin.axis] = origRootRot + u * rootSpin.turns * Math.PI * 2
            }
            return dt < HOLD_AFTER_DROP
          },
          resolve,
        })
        this.startRenderLoop()
      })
    },
    hideMeshes(phase) {
      return new Promise((resolve) => {
        const nodes = this.v3dFacade.getBox().getNodes()
        const order = phase.dropKeys.filter(k => !!nodes[k])
        const axis = phase.dropAxis
        const origP = {}
        for (const k of order) origP[k] = nodes[k].position[axis]
        const startTime = performance.now()
        this._tasks.push({
          step: (t) => {
            let allDone = true
            order.forEach((k, i) => {
              const n = nodes[k]
              const s = startTime + i * HIDE_STAGGER
              if (t < s) { allDone = false; return }
              const u = Math.min(1, (t - s) / HIDE_DURATION)
              if (u < 1) allDone = false
              const e = easeInCubic(u)
              n.position[axis] = origP[k] + HIDE_DISTANCE * e
              if (u >= 1) {
                n.visible = false
                n.position[axis] = origP[k]
              }
            })
            return !allDone
          },
          resolve,
        })
        this.startRenderLoop()
      })
    },
    sleep(ms) {
      return new Promise((resolve) => {
        if (!this._running) return resolve()
        this._sleepTimer = setTimeout(resolve, ms)
      })
    },
  },
}
</script>

<template lang="pug">
  .animation-scene-wrap(:data-model="model")
    .animation-scene-container(ref="container")
    .animation-scene-caption(v-if="!failed && !model")
      p.is-size-6 {{ $t('demo.' + currentModel) }}
    .animation-scene-error(v-if="failed")
      p {{ $t('demo.error') }}
</template>

<style scoped>
.animation-scene-wrap {
  position: relative;
  width: 100%;
}
.animation-scene-container {
  width: 100%;
  aspect-ratio: 4 / 3;
  max-height: 460px;
  min-height: 260px;
  background:
    radial-gradient(color-mix(in srgb, var(--accent) 15%, transparent) 1px, transparent 1px) center / 16px 16px,
    linear-gradient(140deg, var(--soft), var(--tint));
  border-radius: 6px;
  overflow: hidden;
}
.animation-scene-wrap[data-model]:not([data-model="qr"]) .animation-scene-container {
  aspect-ratio: 1.55;
  min-height: 0;
}
.animation-scene-container :deep(canvas) {
  pointer-events: none;
  filter: drop-shadow(0 10px 8px #2c216024);
  display: block;
  width: 100% !important;
  height: 100% !important;
}
.animation-scene-caption {
  margin-top: 0.75rem;
  color: #555;
}
.animation-scene-error {
  margin-top: 0.75rem;
  color: #c00;
}
@media (max-width: 768px) {
  .animation-scene-container {
    aspect-ratio: 1 / 1;
    max-height: 360px;
    min-height: 240px;
  }
  .animation-scene-caption {
    font-size: 0.9rem;
  }
}
</style>
