import { describe, expect, it } from 'vitest'
import { bold, italic, parseTextLine, strike, textSelection } from './textFormatting'

function display(line: string) {
  return parseTextLine(line).map(({ text, style }) => [text, style])
}

describe('QR label formatting', () => {
  it.each([
    ['Текст', 0], ['*Текст*', italic], ['**Текст**', bold],
    ['***Текст***', italic | bold], ['~~Текст~~', strike],
    ['~~***Текст***~~', strike | italic | bold],
  ] as const)('reads %s without printing markers', (message, style) => {
    expect(display(message)).toEqual([['Текст', style]])
  })

  it('keeps unmatched markers, Cyrillic and literal symbols', () => {
    expect(display('5 * 4 = 20~~')).toEqual([['5 * 4 = 20~~', 0]])
    expect(display('Цена **100** ₽')).toEqual([['Цена ', 0], ['100', bold], [' ₽', 0]])
    expect(display('**а *б* в**')).toEqual([['а ', bold], ['б', bold | italic], [' в', bold]])
  })

  it('applies and removes styles on the same selection, even after an astral character', () => {
    const original = '🙂 один два'
    let result = { message: original, start: original.indexOf('один'), end: original.indexOf(' два') }
    for (const [bit, label] of [
      [bold, '**один**'], [italic, '***один***'], [strike, '~~***один***~~'],
      [italic, '~~**один**~~'], [bold, '~~один~~'], [strike, 'один'],
    ] as const) {
      result = textSelection(result.message, result.start, result.end).toggle(bit)
      expect(result.message).toBe('🙂 ' + label + ' два')
      expect(result.message.slice(result.start, result.end)).toBe('один')
    }
  })

  it('changes only the selected characters inside another style', () => {
    const result = textSelection('**ABCD**', 3, 5).toggle(bold)
    expect(result.message).toBe('**A**BC**D**')
    expect(result.message.slice(result.start, result.end)).toBe('BC')
    const joined = textSelection(result.message, 0, result.message.length).toggle(bold)
    expect(joined.message).toBe('**ABCD**')
    expect(textSelection('**ABCD**', 3, 5).toggle(italic).message).toBe('**A*BC*D**')
  })

  it('supports independent adjacent styles and a selection including markers', () => {
    const result = textSelection('**AB**CD', 6, 8).toggle(italic)
    expect(display(result.message)).toEqual([['AB', bold], ['CD', italic]])
    expect(textSelection('**AB**', 0, 6).toggle(bold).message).toBe('AB')
  })

  it('makes each selected line self-contained and preserves empty lines', () => {
    const result = textSelection('Раз\n\nДва', 1, 7).toggle(strike)
    expect(result.message).toBe('Р~~аз~~\n\n~~Дв~~а')
    expect(textSelection(result.message, result.start, result.end).toggle(strike).message).toBe('Раз\n\nДва')
  })

  it('does nothing on a caret or blank selection', () => {
    for (const end of [1, 2]) {
      const selection = textSelection('а б', 1, end)
      expect(selection.hasText).toBe(false)
      expect(selection.toggle(bold)).toEqual({ message: 'а б', start: 1, end })
    }
  })
})
