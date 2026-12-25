import { describe, expect, it } from 'vitest'
import { beatGrid, BEATS } from './beats'

const rate = 8000
function impulses(bpm, drift = 0) {
  const track = new Float32Array(60 * rate)
  const expected = []
  let t = .08
  for (let i = 0; t < 59.9; i++) {
    expected.push(t)
    track.fill(.75, Math.round(t * rate), Math.round(t * rate) + 10)
    t += 60 / bpm + drift * Math.sin(i / 10)
  }
  return { track, expected }
}

describe('promo beat alignment', () => {
  it.each([120, 144, 168, 190])('maps the complete film to %i BPM', bpm => {
    const { track, expected } = impulses(bpm)
    const grid = beatGrid(track, rate)
    expect(grid).toHaveLength(BEATS + 1)
    expect(grid.at(-1) - grid[0]).toBeLessThan(59.7)
    grid.forEach((v, i) => expect(Math.abs(v-expected[i])).toBeLessThan(.011))
  })

  it('follows gradual changes in tempo', () => {
    const { track, expected } = impulses(160, .009)
    const grid = beatGrid(track, rate)
    grid.forEach((v, i) => expect(Math.abs(v-expected[i])).toBeLessThan(.013))
  })

  it('rejects short clips and silence', () => {
    expect(() => beatGrid(new Float32Array(rate), rate)).toThrow('32')
    expect(() => beatGrid(new Float32Array(rate * 45), rate)).toThrow('тишина')
  })
})
