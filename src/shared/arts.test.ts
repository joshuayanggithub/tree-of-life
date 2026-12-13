import { describe, expect, it } from 'vitest'
import { ART, ART_ORDER, artRoles, clumpFill, contrastOn, knotFill, knotText } from './arts'

const contrast = contrastOn

describe('the art options', () => {
  it('has the five options that the owner chose', () => {
    expect(ART_ORDER).toEqual(['plate', 'herbarium', 'bronze', 'ink', 'classic'])
  })

  for (const id of ART_ORDER.filter((a) => a !== 'classic')) {
    it(`${id}: all text is easy to read (4.5 or more)`, () => {
      const a = ART[id]
      const pairs: [string, string, string][] = [
        ['goal', a.text, a.label],
        ['action', a.textLeaf, a.labelLeaf],
        ['done action', a.doneText, a.labelLeaf],
        ['reason', a.cardText, a.card],
      ]
      for (const [what, text, fill] of pairs) {
        const ratio = contrast(text, fill, a.ground)
        expect(ratio, `${what} in ${id}: ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(4.5)
      }
    })
  }
})

describe('the knots and the leaf clusters', () => {
  for (const id of ART_ORDER) {
    it(`${id}: the text on each level of wood, and in the leaves, is readable`, () => {
      const a = ART[id]
      for (let level = 1; level <= 8; level++) expect(contrastOn(knotText(id), knotFill(id, level), a.ground)).toBeGreaterThanOrEqual(4.5)
      const leaf = artRoles(id).roles.leaf
      expect(contrastOn(leaf.text, clumpFill(id), a.ground)).toBeGreaterThanOrEqual(4.5)
    })
    it(`${id}: the wood gets lighter with each level`, () => {
      const a = ART[id]
      const ink = (level: number) => contrastOn('#000000', knotFill(id, level), a.ground)
      for (let level = 1; level < 4; level++) expect(ink(level + 1)).toBeGreaterThan(ink(level))
    })
  }
})
