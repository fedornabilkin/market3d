import { describe, expect, it } from 'vitest'
import { Box3, Group, Vector3 } from 'three'
import { Director } from '@/v3d/director'
import ModelGenerator from '@/v3d/generator/ModelGenerator'
import { createCode128Pattern } from '@/service/barcode/code128'
import { createSteleDemo, demoSettings, exampleRoute, settingsForExample } from './demoModels'

const bounds = object => new Box3().setFromObject(object, true)

describe('Animated examples', () => {
  it.each([
    ['qr', 'qr', 'GeneratorQR'],
    ['key', 'qr', 'GeneratorQR'],
    ['stele', 'stele', 'GeneratorStele'],
    ['barcode', 'barcode', 'GeneratorBarcode'],
    ['grz', 'grz', 'GeneratorGRZ'],
    ['braille', 'braille', 'GeneratorBraille'],
    ['coaster', 'coaster', 'GeneratorCoaster'],
    ['nametag', 'nametag', 'GeneratorNameTag'],
  ])(
    'opens an independent editable copy of the %s example',
    (model, generator, name) => {
      const route = exampleRoute(model)
      expect(route).toEqual({ name, query: { example: model } })
      const preview = demoSettings(model)
      const editor = settingsForExample(route, generator)
      expect(editor).toBeDefined()
      expect(editor).toStrictEqual(preview)
      for (const [key, value] of Object.entries(preview)) {
        if (value && typeof value === 'object') expect(editor[key]).not.toBe(value)
      }
    },
  )

  it('loads the heart without QR blocks and keeps the original QR example intact', () => {
    const key = settingsForExample(exampleRoute('key'), 'qr')
    expect(key.code.active).toBe(false)
    expect(key.icon).toMatchObject({ active: true, name: 'heart', color: '#f0446a', offsetX: -26 })
    expect(key.text).toMatchObject({ message: 'VSQR.RU', offsetX: 6 })
    expect(key.keychain).toMatchObject({ active: true, placement: 'left' })
    expect(settingsForExample(exampleRoute('key'), 'nametag')).toBeUndefined()
    const qr = settingsForExample(exampleRoute('qr'), 'qr')
    expect(qr.code.active).toBe(true)
    expect(qr.icon.name).toBe('check')
  })

  it('keeps form methods and isolates nested edits from the original example', () => {
    const qr = settingsForExample({ query: { example: 'qr' } }, 'qr')
    qr.code.block.ratio = 85
    qr.code.active = false
    qr.code.eventActive()
    expect(qr.icon.isNoneName()).toBe(false)
    expect(demoSettings('qr').code.block.ratio).toBe(100)
  })

  it('ignores absent, mismatched and ambiguous example links', () => {
    for (const example of [undefined, 'qr', ['stele', 'stele'], '__proto__']) {
      expect(settingsForExample({ query: { example } }, 'stele')).toBeUndefined()
    }
    expect(demoSettings('constructor')).toBeUndefined()
  })

  it('seats the stele in the stand with the heart and both inscriptions facing forward', () => {
    const parts = createSteleDemo()
    const { frame, stand, heart, left, right } = parts
    new Group().add(...Object.values(parts)).updateMatrixWorld(true)
    const plate = bounds(frame)
    const foot = bounds(stand)
    expect(foot.max.y).toBeCloseTo(0)
    expect(plate.min.y).toBeLessThan(foot.max.y)
    expect(plate.min.y).toBeGreaterThanOrEqual(foot.min.y)
    expect(foot.getCenter(new Vector3()).z).toBeCloseTo(plate.getCenter(new Vector3()).z)
    expect(bounds(left).max.x).toBeLessThan(0)
    expect(bounds(right).min.x).toBeGreaterThan(0)
    for (const part of [heart, left, right]) {
      expect(bounds(part).max.z).toBeGreaterThan(plate.max.z)
      expect(bounds(part).intersectsBox(plate)).toBe(true)
    }
  })

  it('leaves room for the matching label below the Code 128 bars', () => {
    const director = new Director()
    director.buildGroupBuilder(demoSettings('barcode'))
    const options = director.getEntities()
    const pattern = createCode128Pattern(options.barcode.content)
    expect(options.text.message).toBe(pattern.content)
    const model = new ModelGenerator(options, null, pattern)
    const label = bounds(model.getTextMesh())
    const bars = bounds(model.getBarcodeMesh())
    expect(label.max.y).toBeLessThan(bars.min.y)
    expect(label.min.y).toBeGreaterThan(-options.base.height / 2 + options.border.width)
    expect(bars.max.y).toBeLessThan(options.base.height / 2 - options.border.width)
  })
})
