import { describe, expect, it } from 'vitest'
import { Box3, Group, Vector3 } from 'three'
import { Director } from '@/v3d/director'
import ModelGenerator from '@/v3d/generator/ModelGenerator'
import { createCode128Pattern } from '@/service/barcode/code128'
import { createSteleDemo, barcodeDemoSettings } from './demoModels'

const bounds = object => new Box3().setFromObject(object, true)

describe('Animated examples', () => {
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
    director.buildGroupBuilder(barcodeDemoSettings())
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
