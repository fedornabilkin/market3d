import { describe, expect, it } from 'vitest'
import { Box3 } from 'three'
import { demoSettings } from '@/components/example/demoModels'
import ModelGenerator from './ModelGenerator'
import { buildPrintableModel } from '../print/PrintableModelBuilder'
import { buildMaterialVolumes } from '../print/ManifoldKernel'

function label(message, enabled = true) {
  const settings = demoSettings('qr')
  settings.code.active = enabled
  Object.assign(settings.text, { message, size: 5, depth: 1.2, offsetX: 2 })
  const generator = new ModelGenerator(settings)
  return { text: generator.getTextMesh({ inline: true }), base: generator.getBaseMesh(), settings }
}

const bounds = mesh => new Box3().setFromObject(mesh, true)
const fontOf = mesh => mesh.geometry.parameters.options.font.data

describe('QR label geometry', () => {
  it('uses the right font and advance for each fragment including spaces', () => {
    const { text } = label('Я *А***Б** ***В***')
    const [regular, italic, bold, combined] = text.children
    expect(text.children).toHaveLength(4)
    const faces = [regular, italic, bold, combined].map(fontOf)
    expect(new Set(faces).size).toBe(4)
    expect(italic.position.x - regular.position.x).toBeCloseTo(
      (faces[0].glyphs['Я'].ha + faces[0].glyphs[' '].ha) * 5 / faces[0].resolution,
    )
    expect(new Set(text.children.map(m => m.position.y)).size).toBe(1)
    expect(faces[2]).toBe(fontOf(label('**Б**').text.children[0]))
    expect(faces[3]).toBe(fontOf(label('***В***').text.children[0]))
  })

  it('keeps multiline height, empty lines and the position of unedited lines', () => {
    const original = label('А\n\nБ')
    const edited = label('А\n\n~~Б~~')
    expect(edited.settings.text.height).toBe(original.settings.text.height)
    expect(bounds(edited.text.children[0])).toEqual(bounds(original.text.children[0]))
    expect(edited.text.children[0].position.y - edited.text.children[1].position.y).toBe(14)
  })

  it('builds a single joined strike over the selected glyphs in both print paths', async () => {
    const { text, base, settings } = label('А ~~Б**В**~~ Г', false)
    const bars = text.children.filter(mesh => mesh.geometry.type === 'BoxGeometry')
    expect(bars).toHaveLength(1)
    const bar = bars[0]
    const range = bounds(bar)
    expect(range.min.x).toBeGreaterThan(bounds(text.children[0]).max.x)
    expect(range.max.x).toBeLessThan(bounds(text.children.at(-1)).min.x)
    expect(range.min.z).toBeCloseTo(settings.base.depth)
    expect(range.max.z).toBeCloseTo(settings.base.depth + settings.text.depth)
    expect(bar.material).toBe(text.children[0].material)
    const parts = [{ id: 'base', object: base, isBase: true }, { id: 'text', object: text }]
    const { validation, geometry } = await buildPrintableModel(parts)
    expect(validation.diagnostics).toEqual([])
    expect(validation.componentCount).toBe(1)
    geometry.dispose()
    const colors = await buildMaterialVolumes([base, text])
    expect(colors.map(volume => volume.color)).toEqual(['#CCFFF1', '#5040C8'])
  })
})
