// The message is the existing plain-text field used by history, JSON and links.
// One, two and three stars switch italic, bold or both. Double tildes switch
// the strike independently, including across a change of font.
export const italic = 1
export const bold = 2
export const strike = 4
const styles = [italic, bold, strike]

interface Run {
  text: string
  start: number
  style: number
}

export function parseTextLine(line: string): Run[] {
  const markers = new Map<number, { length: number, style: number }>()
  const open = new Map<number, number>()
  // Pair the delimiters before rendering so unfinished markup stays visible.
  for (const match of line.matchAll(/\\[~*\\]|\*+|~~/g)) {
    const token = match[0]
    const start = match.index!
    if (token.startsWith('\\')) {
      markers.set(start, { length: 1, style: 0 })
      continue
    }
    const mask = token === '~~' ? strike : token.length
    if (token.length > 3) continue
    for (const bit of styles) {
      if (!(mask & bit)) continue
      const first = open.get(bit)
      if (first === undefined) {
        open.set(bit, start)
      } else {
        for (const index of [first, start]) {
          const marker = markers.get(index) ?? { length: 0, style: 0 }
          marker.style |= bit
          marker.length += bit === strike ? 2 : bit
          markers.set(index, marker)
        }
        open.delete(bit)
      }
    }
  }

  const runs: Run[] = []
  let start = 0
  let style = 0
  for (const index of [...markers.keys()].sort((a, b) => a - b)) {
    if (index > start) runs.push({ text: line.slice(start, index), style, start })
    const marker = markers.get(index)!
    style ^= marker.style
    start = index + marker.length
  }
  if (start < line.length) runs.push({ text: line.slice(start), style, start })
  return runs
}

function transition(from: number, to: number) {
  const changed = from ^ to
  const stars = '*'.repeat(changed & (italic | bold))
  if (!(changed & strike)) return stars
  return to & strike ? '~~' + stars : stars + '~~'
}

// All offsets use UTF-16, just like textarea.selectionStart/selectionEnd.
export function textSelection(message: string, start: number, end: number) {
  let offset = 0
  let active = italic | bold | strike
  let hasText = false
  const lines = message.split('\n').map(line => {
    const left = Math.max(0, start - offset)
    const right = Math.min(line.length, end - offset)
    offset += line.length + 1
    if (left >= right) return line
    const pieces: { text: string, style: number, selected: boolean }[] = []
    for (const run of parseTextLine(line)) {
      const first = Math.max(0, Math.min(run.text.length, left - run.start))
      const last = Math.max(first, Math.min(run.text.length, right - run.start))
      const selected = run.text.slice(first, last)
      if (selected.trim()) {
        active &= run.style
        hasText = true
      }
      if (first) pieces.push({ text: run.text.slice(0, first), style: run.style, selected: false })
      if (selected) pieces.push({ text: selected, style: run.style, selected: true })
      if (last < run.text.length) pieces.push({ text: run.text.slice(last), style: run.style, selected: false })
    }
    return pieces
  })

  function toggle(bit: number) {
    if (!hasText) return { message, start, end }
    let result = ''
    let from = -1
    let to = 0
    for (const [index, line] of lines.entries()) {
      if (index) result += '\n'
      if (typeof line === 'string') {
        result += line
        continue
      }
      let current = 0
      for (const piece of line) {
        let next = piece.style
        if (piece.selected) next = active & bit ? next & ~bit : next | bit
        result += transition(current, next)
        if (piece.selected && from < 0) from = result.length
        result += piece.text.replace(/[\\*~]/g, '\\$&')
        if (piece.selected) to = result.length
        current = next
      }
      result += transition(current, 0)
    }
    return { message: result, start: from, end: to }
  }

  return { active: hasText ? active : 0, hasText, toggle }
}
