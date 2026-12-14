import { describe, expect, it } from 'vitest'
import { shownBox } from '../graph/geometry'
import { applyPositions, growTree, tidy } from '../graph/layout'
import type { GoalDocument } from '../graph/model'
import { sampleDocument } from '../graph/sample'
import { grownTo, measureNodes, NODE_PAD, scaleNode, select, turnNode, upgrade, useStore, withGroups } from './store'

describe('old data with turned text', () => {
  it('becomes a turned box with the width of the text and the same centre', () => {
    const doc = sampleDocument()
    const n = doc.nodes.impact
    const old: GoalDocument = { ...doc, nodes: { ...doc.nodes, impact: { ...n, w: 70, h: 216, textRotation: 90, textW: 180 } } }
    const node = upgrade(old).nodes.impact
    expect(node.rotation).toBe(90)
    expect(node.w).toBe(180 + NODE_PAD.x * 2)
    expect(node.x + node.w / 2).toBe(n.x + 70 / 2)
    expect(node.h).toBeCloseTo(70, 6)
    expect(node.y + node.h / 2).toBeCloseTo(n.y + 216 / 2, 6)
    expect('textRotation' in node).toBe(false)
    expect('textW' in node).toBe(false)
  })

  it('gives a level node for text that was turned back to level', () => {
    const doc = sampleDocument()
    const old: GoalDocument = { ...doc, nodes: { ...doc.nodes, give: { ...doc.nodes.give, textRotation: 0, textW: 150 } } }
    expect(upgrade(old).nodes.give.rotation).toBeUndefined()
  })

  it('does not change new data', () => {
    const doc = sampleDocument()
    expect(upgrade(doc)).toBe(doc)
  })
})

describe('turn and scale of a node', () => {
  it('turns about the centre and keeps the angle from -180 to 180', () => {
    const doc = sampleDocument()
    const turned = turnNode(doc, 'impact', 270).nodes.impact
    expect(turned.rotation).toBe(-90)
    expect(turned.x).toBe(doc.nodes.impact.x)
    expect(turnNode(doc, 'impact', 360).nodes.impact.rotation).toBeUndefined()
  })

  it('scales the box about its centre, and back to the normal size', () => {
    const doc = sampleDocument()
    const n = doc.nodes.impact
    const big = scaleNode(doc, 'impact', 2)
    const b = big.nodes.impact
    expect(b.scale).toBe(2)
    expect(b.w).toBe(n.w * 2)
    expect(b.h).toBe(n.h * 2)
    expect(b.x + b.w / 2).toBeCloseTo(n.x + n.w / 2, 0)
    const back = scaleNode(big, 'impact', 1).nodes.impact
    expect(back.scale).toBeUndefined()
    expect(back.w).toBe(n.w)
  })
})

describe('a turned box that gets more lines of text', () => {
  const corner = (b: { x: number; y: number; w: number; h: number; rotation?: number }, sx: number, sy: number) => {
    const a = ((b.rotation ?? 0) * Math.PI) / 180
    const lx = (sx * b.w) / 2
    const ly = (sy * b.h) / 2
    return { x: b.x + b.w / 2 + lx * Math.cos(a) - ly * Math.sin(a), y: b.y + b.h / 2 + lx * Math.sin(a) + ly * Math.cos(a) }
  }
  it('keeps its top border where it is (roots at the top)', () => {
    const box = { x: 100, y: 50, w: 200, h: 40, rotation: 35 }
    const grown = { ...box, ...grownTo(box, 70, false) }
    expect(corner(grown, -1, -1).x).toBeCloseTo(corner(box, -1, -1).x, 6)
    expect(corner(grown, -1, -1).y).toBeCloseTo(corner(box, -1, -1).y, 6)
  })
  it('keeps its bottom border where it is (roots at the bottom)', () => {
    const box = { x: 100, y: 50, w: 200, h: 40, rotation: -80 }
    const grown = { ...box, ...grownTo(box, 70, true) }
    expect(corner(grown, 1, 1).x).toBeCloseTo(corner(box, 1, 1).x, 6)
    expect(corner(grown, 1, 1).y).toBeCloseTo(corner(box, 1, 1).y, 6)
  })
})

describe('layouts with turned and scaled nodes', () => {
  const overlaps = (doc: GoalDocument) => {
    const boxes = Object.values(doc.nodes).map(shownBox)
    let count = 0
    for (let i = 0; i < boxes.length; i++)
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i]
        const b = boxes[j]
        if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) count++
      }
    return count
  }
  const changed = () => {
    let doc = sampleDocument()
    doc = turnNode(doc, 'impact', 90)
    doc = turnNode(doc, 'world', 30)
    doc = scaleNode(doc, 'hunger', 2.5)
    return doc
  }

  it('Tidy keeps the space that a turned or scaled box covers free', () => {
    const doc = changed()
    expect(overlaps(applyPositions(doc, tidy(doc)))).toBe(0)
  })

  it('the tree layout keeps them apart too', () => {
    const doc = changed()
    expect(overlaps(applyPositions(doc, growTree(doc)))).toBe(0)
  })

  it('a layout moves a turned box, and does not change its size or angle', () => {
    const doc = changed()
    const laid = applyPositions(doc, tidy(doc)).nodes.impact
    expect(laid.w).toBe(doc.nodes.impact.w)
    expect(laid.rotation).toBe(90)
  })
})

describe('store batching and stability', () => {
  it('batches multiple node height measurements in one store update', () => {
    const doc = sampleDocument()
    useStore.setState({ doc })
    let updates = 0
    const unsub = useStore.subscribe(() => {
      updates++
    })
    try {
      measureNodes([
        ['world', 96],
        ['hunger', 84],
      ])
    } finally {
      unsub()
    }
    expect(updates).toBe(1)
    expect(useStore.getState().doc.nodes.world.h).toBe(96)
    expect(useStore.getState().doc.nodes.hunger.h).toBe(84)
  })

  it('keeps the same selection reference when the ids do not change', () => {
    select(['world', 'hunger'])
    const first = useStore.getState().selection
    select(['world', 'hunger'])
    expect(useStore.getState().selection).toBe(first)
    select([])
  })

  it('expands grouped items without scanning when ungrouped', () => {
    const doc = sampleDocument()
    const ids = ['world']
    expect(withGroups(doc, ids, null)).toBe(ids)
    const grouped: GoalDocument = {
      ...doc,
      nodes: {
        ...doc.nodes,
        world: { ...doc.nodes.world, groupId: 'g1' },
        hunger: { ...doc.nodes.hunger, groupId: 'g1' },
      },
    }
    expect(withGroups(grouped, ['world'], null).sort()).toEqual(['hunger', 'world'])
    expect(withGroups(grouped, ['world'], 'g1')).toEqual(['world'])
  })
})
