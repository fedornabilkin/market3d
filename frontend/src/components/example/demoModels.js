import { Barcode, Base, Border, Code, CoasterRings, Icon, Keychain, Magnet, NameTag, Text } from '@/v3d/entity'
import { createStele, defaultSteleSettings, standDimensions } from '@/v3d/generator/SteleGenerator'

function steleDemoSettings() {
  const settings = defaultSteleSettings()
  settings.keychain.active = false
  settings.bodyColor = '#ffdbbd'
  settings.standColor = '#653ba1'
  settings.heartColor = '#ed2457'
  Object.assign(settings.left, { message: 'Я', color: '#592582', size: 5 })
  Object.assign(settings.right, { message: 'VSQR', color: '#592582', size: 5 })

  return { stele: settings }
}

export function createSteleDemo({ stele: settings } = steleDemoSettings()) {
  const { body, stand } = createStele(settings)
  // The generator lays out two pieces on the print bed. Use the tab shoulder
  // as the origin and align the stand's slot with the middle of the plate.
  const [profile, left, right] = body.children
  const [frame, heart] = profile.children
  stand.rotation.x = -Math.PI / 2
  stand.position.set(0, -standDimensions(settings).height, settings.depth / 2)
  return { stand, frame, heart, left, right }
}

function barcodeDemoSettings() {
  const content = 'VSQR-3D'
  return {
    base: new Base({ active: true, width: 76, height: 42, cornerRadius: 4, color: '#c4f6ff' }),
    border: new Border({ active: true, color: '#0288a9' }),
    code: new Code(),
    keychain: new Keychain(),
    magnet: new Magnet(),
    barcode: new Barcode({ active: true, content, height: 22, color: '#183469' }),
    text: new Text({ active: true, message: content, size: 5, offsetY: -13, color: '#174d90' }),
  }
}

function qrDemoSettings() {
  return {
    base: new Base({
      active: true, offsetX: 0, offsetY: 0, offsetZ: 0,
      color: '#ccfff1', depth: 3, width: 55, height: 70,
      shape: 'roundedRectangle', cornerRadius: 5,
    }),
    border: new Border({ active: true, offsetX: 0, offsetY: 0, offsetZ: 0, color: '#6151dc', depth: 1, width: 1 }),
    code: new Code({
      active: true, offsetX: 0, offsetY: 0, offsetZ: 0, color: '#312278',
      depth: 1, margin: 2, cityMode: false, depthMax: 2,
      errorCorrectionLevel: 'H', emptyCenter: true, invert: false,
      block: { ratio: 100, cityMode: false, depth: 2, shape: 'classic' },
    }),
    text: new Text({
      active: true, offsetX: 0, offsetY: 0, offsetZ: 0, color: '#5040c8',
      depth: 1, height: 10, message: 'VSQR.RU',
      placement: 'center', align: 'center', margin: 1, size: 8,
    }),
    icon: new Icon({
      name: 'check', active: true, offsetX: 0, offsetY: 0, offsetZ: 0,
      color: '#f5575e', ratio: 20, inverted: false,
      src: '<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false" data-prefix="fas" data-icon="check" class="svg-inline--fa fa-check fa-w-16" role="img" viewBox="0 0 512 512"><path fill="currentColor" d="M173.898 439.404l-166.4-166.4c-9.997-9.997-9.997-26.206 0-36.204l36.203-36.204c9.997-9.998 26.207-9.998 36.204 0L192 312.69 432.095 72.596c9.997-9.997 26.207-9.997 36.204 0l36.203 36.204c9.997 9.997 9.997 26.206 0 36.204l-294.4 294.401c-9.998 9.997-26.207 9.997-36.204-.001z"/></svg>',
    }),
    keychain: new Keychain({
      active: true, offsetX: 0, offsetY: 0, offsetZ: 0,
      color: '#6553d9', height: 3, placement: 'top', holeDiameter: 10, borderWidth: 6, mirror: false,
    }),
    magnet: new Magnet({ active: false, offsetX: 0, offsetY: 0, offsetZ: 0.6, color: null, depth: 1, shape: 'round', size: 10, count: 1, gap: 1, hidden: false }),
    content: 'vsqr.ru',
    wifi: { ssid: '', password: '', security: 'WPA', hidden: false },
    email: { recipient: '', subject: '', body: '' },
    contact: { firstName: '', lastName: '', organization: '', role: '', cell: '', phone: '', fax: '', email: '', street: '', postcode: '', city: '', state: '', country: '', website: '' },
    sms: { recipient: '', message: '' },
    activeTabIndex: 0,
  }
}

function grzDemoSettings() {
  return {
    base: new Base({ active: true, width: 60, height: 14, depth: 2, cornerRadius: 3, offsetX: 0, offsetY: 0, offsetZ: 0, color: '#ace9ff', shape: 'roundedRectangle' }),
    format: 'standard',
    fontSize: 8,
    textDepth: 1,
    letter1: 'А',
    digits: '001',
    letter2: 'А',
    letter3: 'А',
    region: '77',
    textColor: '#123f97',
    flagEnabled: true,
    border: new Border({ active: true, offsetX: 0, offsetY: 0, offsetZ: 0, color: '#1d69df', depth: 1, width: 1 }),
    keychain: new Keychain({ active: true, offsetX: 0, offsetY: 0, offsetZ: 0, color: '#2377ed', height: 3, placement: 'left', holeDiameter: 6, borderWidth: 3, mirror: false }),
  }
}

function brailleDemoSettings() {
  return {
    base: new Base({ active: true, width: 31, height: 18, depth: 3, cornerRadius: 3, offsetX: 0, offsetY: 0, offsetZ: 0, color: '#79e5c4', shape: 'roundedRectangle' }),
    text: 'vsqr',
    dotMode: 6,
    dotDiameter: 1.5,
    dotHeight: 1,
    dotSpacingX: 2.5,
    dotSpacingY: 2.5,
    cellSpacing: 6,
    lineSpacing: 10,
    dotColor: '#174976',
    showPlainText: true,
    plainTextSize: 4,
    plainTextColor: '#075567',
    padding: 4,
    keychain: new Keychain({ active: true, offsetX: 0, offsetY: 0, offsetZ: 0, color: '#118b8a', height: 3, placement: 'topRight', holeDiameter: 6, borderWidth: 3, mirror: false }),
  }
}

function coasterDemoSettings() {
  return {
    base: new Base({ active: true, width: 90, height: 90, depth: 3, cornerRadius: 5, shape: 'circle', segments: 64, offsetX: 0, offsetY: 0, offsetZ: 0, color: '#ffca6c' }),
    text: new Text({
      active: true, message: 'подставка для кружки', size: 6, depth: 1, mode: 'circular',
      circularRadius: 35, color: '#943c28', offsetX: 0, offsetY: 0, offsetZ: 0,
      height: 10, placement: 'center', align: 'center', margin: 1,
    }),
    icon: new Icon({
      active: true, name: 'home', ratio: 20, offsetX: 0, offsetY: 0, offsetZ: 0,
      color: '#b61f61', inverted: false,
      src: '<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false" data-prefix="fas" data-icon="home" class="svg-inline--fa fa-home fa-w-18" role="img" viewBox="0 0 576 512"><path fill="currentColor" d="M280.37 148.26L96 300.11V464a16 16 0 0 0 16 16l112.06-.29a16 16 0 0 0 15.92-16V368a16 16 0 0 1 16-16h64a16 16 0 0 1 16 16v95.64a16 16 0 0 0 16 16.05L464 480a16 16 0 0 0 16-16V300L295.67 148.26a12.19 12.19 0 0 0-15.3 0zM571.6 251.47L488 182.56V44.05a12 12 0 0 0-12-12h-56a12 12 0 0 0-12 12v72.61L318.47 43a48 48 0 0 0-61 0L4.34 251.47a12 12 0 0 0-1.6 16.9l25.5 31A12 12 0 0 0 45.15 301l235.22-193.74a12.19 12.19 0 0 1 15.3 0L530.9 301a12 12 0 0 0 16.9-1.6l25.5-31a12 12 0 0 0-1.7-16.93z"/></svg>',
    }),
    rings: new CoasterRings({ active: true, count: 4, ringWidth: 1.5, spacing: 3, startRadius: 15, offsetX: 0, offsetY: 0, offsetZ: 0, color: '#ec5d38', depth: 1 }),
    code: { active: false },
    keychain: new Keychain({ active: false, offsetX: 0, offsetY: 0, offsetZ: 0, color: null, height: 3, placement: 'top', holeDiameter: 6, borderWidth: 3, mirror: false }),
  }
}

function nametagDemoSettings() {
  return { nametag: new NameTag({
    active: true,
    color: '#6732a7', depth: 2, message: 'VSQR',
    fontName: 'Inter_ExtraBold',
    customFontData: null, customFontName: null,
    size: 18, letterSpacing: 1.2,
    backing: { active: true, padding: 4, depth: 2, color: '#efa8e9', curveSegments: 6 },
    bevel: { active: true, size: 0.3, thickness: 0.3, segments: 3 },
    hollow: { active: false, wallThickness: 0.8, floorThickness: 0.6 },
    randomHeight: { active: true, variance: 0.35, seed: 42 },
    keychain: { active: true, placement: 'topLeft', holeDiameter: 6, borderWidth: 5, height: 6, color: '#df5cb4', offsetX: -2, offsetY: 3 },
  }) }
}

// A URL selects only a built-in model. The gallery and editor each get a fresh copy.
const examples = {
  qr: qrDemoSettings,
  stele: steleDemoSettings,
  barcode: barcodeDemoSettings,
  grz: grzDemoSettings,
  braille: brailleDemoSettings,
  coaster: coasterDemoSettings,
  nametag: nametagDemoSettings,
}

export function demoSettings(model) {
  if (Object.hasOwn(examples, model)) return examples[model]()
}

export function settingsForExample(route, model) {
  if (route.query.example === model) return demoSettings(model)
}
