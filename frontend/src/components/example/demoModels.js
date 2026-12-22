import { Barcode, Base, Border, Text } from '@/v3d/entity'
import { createStele, defaultSteleSettings, standDimensions } from '@/v3d/generator/SteleGenerator'

export function createSteleDemo() {
  const settings = defaultSteleSettings()
  settings.keychain.active = false
  settings.bodyColor = '#ffdbbd'
  settings.standColor = '#653ba1'
  settings.heartColor = '#ed2457'
  Object.assign(settings.left, { message: 'Я', color: '#592582', size: 5 })
  Object.assign(settings.right, { message: 'VSQR', color: '#592582', size: 5 })

  const { body, stand } = createStele(settings)
  // The generator lays out two pieces on the print bed. Use the tab shoulder
  // as the origin and align the stand's slot with the middle of the plate.
  const [profile, left, right] = body.children
  const [frame, heart] = profile.children
  stand.rotation.x = -Math.PI / 2
  stand.position.set(0, -standDimensions(settings).height, settings.depth / 2)
  return { stand, frame, heart, left, right }
}

export function barcodeDemoSettings() {
  const content = 'VSQR-3D'
  return {
    base: new Base({ active: true, width: 76, height: 42, cornerRadius: 4, color: '#c4f6ff' }),
    border: new Border({ active: true, color: '#0288a9' }),
    barcode: new Barcode({ active: true, content, height: 22, color: '#183469' }),
    text: new Text({ active: true, message: content, size: 5, offsetY: -13, color: '#174d90' }),
  }
}
