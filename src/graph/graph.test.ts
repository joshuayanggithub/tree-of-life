import { describe, expect, it } from 'vitest'
import { bendFromPoint, bendPoint, borderPoint, boundsOf, boxesOverlap, branchShape, center, edgeCurve, edgePath } from './geometry'
import { applyPositions, growTree, placeCards, routeEdges, tidy } from './layout'
import type { Box, GoalDocument, GoalEdge } from './model'
import { ancestors, branchOf, descendants, focusOf, levelsOf, leafLoads, leaves, mainEdges, problemsOf, roleOf, roots, wouldCreateCycle } from './rules'
import { sampleDocument } from './sample'

const doc = sampleDocument()

describe('graph rules', () => {
  it('finds the roots and the leaves', () => {
    expect(roots(doc).sort()).toEqual(['health', 'world'])
    expect(leaves(doc).sort()).toEqual(['career', 'exercise', 'foodbank', 'give', 'research'])
  })

  it('gives each node a role', () => {
    expect(roleOf(doc, 'world')).toBe('root')
    expect(roleOf(doc, 'hunger')).toBe('middle')
    expect(roleOf(doc, 'give')).toBe('leaf')
  })

  it('permits a node with two parents', () => {
    expect(ancestors(doc, 'give').sort()).toEqual(['hunger', 'impact', 'world'])
    expect(wouldCreateCycle(doc, 'knowledge', 'give')).toBeNull()
  })

  it('refuses an edge from a node to itself', () => {
    expect(wouldCreateCycle(doc, 'world', 'world')).toEqual({ nodes: ['world'], edges: [] })
  })

  it('refuses an edge from a child back to its ancestor, and gives the path', () => {
    // New edge: give (parent) → world (child). The loop is world → hunger|impact → give → world.
    const path = wouldCreateCycle(doc, 'give', 'world')
    expect(path).not.toBeNull()
    expect(path!.nodes[0]).toBe('world')
    expect(path!.nodes[path!.nodes.length - 1]).toBe('give')
    expect(path!.nodes).toHaveLength(3)
    expect(path!.edges).toHaveLength(2)
    for (const id of path!.edges) expect(doc.edges[id]).toBeDefined()
  })

  it('selects a branch', () => {
    expect(branchOf(doc, 'hunger').sort()).toEqual(['foodbank', 'give', 'hunger'])
    expect(descendants(doc, 'exercise')).toEqual([])
  })

  it('finds no problem in the example, and finds a missing node', () => {
    expect(problemsOf(doc)).toEqual([])
    const broken: GoalDocument = { ...doc, nodes: { ...doc.nodes } }
    delete broken.nodes.give
    expect(problemsOf(broken).length).toBeGreaterThan(0)
  })
})

describe('tree structure for the Tree style', () => {
  it('gives each item with a parent one main branch', () => {
    const main = mainEdges(doc)
    // 8 nodes have a parent. 'give' and 'career' have two parents, and each gets one main branch.
    expect(main.size).toBe(8)
    expect(main.has('hunger-give')).toBe(true)
    expect(main.has('impact-give')).toBe(false)
    expect(main.has('impact-career')).toBe(true)
    expect(main.has('health-career')).toBe(false)
  })

  it('lets you set the main branch', () => {
    const edges = { ...doc.edges, 'impact-give': { ...doc.edges['impact-give'], main: true } }
    const main = mainEdges({ nodes: doc.nodes, edges })
    expect(main.has('impact-give')).toBe(true)
    expect(main.has('hunger-give')).toBe(false)
  })

  it('counts the leaves that each node carries', () => {
    const loads = leafLoads(doc)
    expect(loads.give).toBe(1)
    expect(loads.hunger).toBe(2)
    expect(loads.impact).toBe(1)
    expect(loads.world).toBe(4)
    expect(loads.health).toBe(1)
  })

  it('draws a branch that is wide at the parent and narrow at the child', () => {
    const path = edgePath({ kind: 'curved', bend: null }, { x: 0, y: 0, w: 200, h: 60 }, { x: 0, y: 300, w: 200, h: 60 })
    const d = branchShape(path, 20, 6, 4)
    const points = [...d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((m) => ({ x: Number(m[1]), y: Number(m[2]) }))
    expect(points).toHaveLength(10)
    // The edge is vertical at x = 100. The first and last points are the two sides at the parent end.
    expect(Math.abs(points[0].x - points[9].x)).toBeCloseTo(20)
    expect(Math.abs(points[4].x - points[5].x)).toBeCloseTo(6)
    expect(d.endsWith('Z')).toBe(true)
  })
})

describe('the tree layout', () => {
  const centre = (d: GoalDocument, id: string) => ({ x: d.nodes[id].x + d.nodes[id].w / 2, y: d.nodes[id].y + d.nodes[id].h / 2 })

  it('grows each tree up from its root with no overlaps', () => {
    const up = { ...doc, settings: { ...doc.settings, direction: 'up' as const } }
    const grown = applyPositions(up, growTree(up))
    const list = Object.values(grown.nodes)
    for (const a of list) for (const b of list) if (a.id < b.id) expect(boxesOverlap(a, b)).toBe(false)
    // Each main branch goes up.
    for (const id of mainEdges(grown)) {
      const e = grown.edges[id]
      expect(centre(grown, e.child).y).toBeLessThan(centre(grown, e.parent).y)
    }
    // The branches of one root go out to the two sides.
    const xs = ['hunger', 'impact', 'knowledge'].map((id) => centre(grown, id).x)
    expect(Math.min(...xs)).toBeLessThan(centre(grown, 'world').x)
    expect(Math.max(...xs)).toBeGreaterThan(centre(grown, 'world').x)
    // The two roots are on one line.
    expect(centre(grown, 'world').y).toBeCloseTo(centre(grown, 'health').y, 0)
  })

  it('puts all roots on one line in the layered layout', () => {
    const laid = applyPositions(doc, tidy(doc))
    const tops = roots(laid).map((id) => laid.nodes[id].y)
    expect(tops.length).toBeGreaterThan(1)
    expect(new Set(tops).size).toBe(1)
    // Each child is still below its parent.
    for (const e of Object.values(laid.edges)) expect(laid.nodes[e.child].y).toBeGreaterThan(laid.nodes[e.parent].y)
  })

  it('keeps the left-to-right order of siblings in the layered layout', () => {
    const base = sampleDocument()
    const node = (id: string, x: number, y: number) => ({ ...base.nodes.world, id, x, y, w: 200, h: 60 })
    const edge = (id: string, parent: string, child: string): GoalEdge => ({ ...base.edges['world-hunger'], id, parent, child, bend: null, card: null })
    // The children are in the order z, m, a from left to right: not the order of their ids.
    const d: GoalDocument = {
      ...base,
      nodes: { r: node('r', 300, 0), z: node('z', 0, 200), m: node('m', 300, 200), a: node('a', 600, 200) },
      edges: { rz: edge('rz', 'r', 'z'), rm: edge('rm', 'r', 'm'), ra: edge('ra', 'r', 'a') },
    }
    for (let i = 0; i < 3; i++) {
      // The order stays the same after each Tidy, also when the nodes start in a different place.
      const at = tidy(i === 0 ? d : { ...d, nodes: { ...d.nodes, z: { ...d.nodes.z, x: -50 + i } } })
      expect(at.z.x).toBeLessThan(at.m.x)
      expect(at.m.x).toBeLessThan(at.a.x)
    }
  })

  it('takes an edge around a node that is not one of its ends', () => {
    const base = sampleDocument()
    const node = (id: string, y: number) => ({ ...base.nodes.world, id, x: 0, y, w: 200, h: 60 })
    const edge = (id: string, parent: string, child: string): GoalEdge => ({ ...base.edges['world-hunger'], id, parent, child, bend: null, card: null })
    const line: GoalDocument = { ...base, nodes: { a: node('a', 0), b: node('b', 200), c: node('c', 400) }, edges: { ab: edge('ab', 'a', 'b'), ac: edge('ac', 'a', 'c') } }
    const through = (d: GoalDocument) => {
      const path = edgePath(d.edges.ac, d.nodes.a, d.nodes.c)
      let count = 0
      for (let t = 0.06; t < 0.95; t += 0.04) if (boxesOverlap({ ...path.pointAt(t), w: 0, h: 0 }, d.nodes.b)) count++
      return count
    }
    expect(through(line)).toBeGreaterThan(0)
    const routed = routeEdges(line, false)
    expect(through(routed)).toBe(0)
    expect(routed.edges.ac.bend?.auto).toBe(true)
    // An edge that is clear stays as it is, and a bend that you made by hand stays.
    expect(routed.edges.ab.bend).toBeNull()
    const byHand = { ...line, edges: { ...line.edges, ac: { ...line.edges.ac, bend: { along: 0.5, perp: 0.01 } } } }
    expect(routeEdges(byHand, false).edges.ac.bend).toEqual({ along: 0.5, perp: 0.01 })
    // After the node moves away, the next layout removes the bend that the layout made.
    const moved = { ...routed, nodes: { ...routed.nodes, b: { ...routed.nodes.b, x: 600 } } }
    expect(routeEdges(moved, false).edges.ac.bend).toBeNull()
  })

  it('puts each text card on a free part of its edge', () => {
    const up = { ...doc, settings: { ...doc.settings, direction: 'up' as const } }
    const grown = placeCards(applyPositions(up, growTree(up)), true)
    const cards: Box[] = []
    for (const e of Object.values(grown.edges)) {
      if (!e.card) continue
      const path = edgePath(e, grown.nodes[e.parent], grown.nodes[e.child], true)
      cards.push({ x: path.anchor.x + e.card.dx - e.card.w / 2, y: path.anchor.y + e.card.dy - 24, w: e.card.w, h: 48 })
    }
    expect(cards).toHaveLength(5)
    for (const card of cards) {
      for (const node of Object.values(grown.nodes)) expect(boxesOverlap(card, node)).toBe(false)
      for (const other of cards) if (other !== card) expect(boxesOverlap(card, other)).toBe(false)
    }
  })

  it('grows down when the roots are at the top, and gives the same result each time', () => {
    const grown = applyPositions(doc, growTree(doc))
    expect(centre(grown, 'hunger').y).toBeGreaterThan(centre(grown, 'world').y)
    expect(growTree(doc)).toEqual(growTree(doc))
  })
})

describe('the shape of a branch', () => {
  it('leaves the parent at an angle, toward its child', () => {
    const parent = { x: 0, y: 300, w: 200, h: 60 }
    const child = { x: 400, y: 0, w: 200, h: 60 }
    const plain = edgePath({ kind: 'curved', bend: null }, parent, child)
    const branch = edgePath({ kind: 'curved', bend: null }, parent, child, true)
    expect(branch.start).toEqual(plain.start)
    expect(branch.end).toEqual(plain.end)
    // At 20 percent of its length, the branch is farther on its way to the side than the plain curve.
    expect(branch.pointAt(0.2).x - branch.start.x).toBeGreaterThan(plain.pointAt(0.2).x - plain.start.x + 10)
  })
})

describe('rotation of a node', () => {
  const flat = { x: 0, y: 0, w: 200, h: 60 }
  const below = { x: 0, y: 300, w: 200, h: 60 }

  it('does not change the path of an edge when the rotation is 0', () => {
    const a = edgePath({ kind: 'curved', bend: null }, flat, below)
    const b = edgePath({ kind: 'curved', bend: null }, { ...flat, rotation: 0 }, below)
    expect(b.d).toBe(a.d)
  })

  it('puts the border point on the border that shows', () => {
    // A quarter turn: the box that shows is 60 wide and 200 high, around the centre (100, 30).
    const p = borderPoint({ ...flat, rotation: 90 }, { x: 100, y: 1000 })
    expect(p.x).toBeCloseTo(100)
    expect(p.y).toBeCloseTo(130)
  })

  it('attaches an edge to the side that points to the other node', () => {
    // After a half turn, the side that was the top points down to the child.
    const path = edgePath({ kind: 'curved', bend: null }, { ...flat, rotation: 180 }, below)
    expect(path.start.x).toBeCloseTo(100)
    expect(path.start.y).toBeCloseTo(60)
    expect(path.end).toEqual({ x: 100, y: 300 })
    // A small turn moves the end of the edge with the side of the box.
    const small = edgePath({ kind: 'curved', bend: null }, { ...flat, rotation: 10 }, below)
    expect(small.start.x).toBeLessThan(100)
    expect(small.start.y).toBeGreaterThan(55)
  })

  it('gives the area that a node with a rotation covers', () => {
    const b = boundsOf([{ ...flat, rotation: 90 }])
    expect(b?.x).toBeCloseTo(70)
    expect(b?.y).toBeCloseTo(-70)
    expect(b?.w).toBeCloseTo(60)
    expect(b?.h).toBeCloseTo(200)
  })

  it('keeps the top and bottom sides of a level node when its neighbour has a rotation', () => {
    // The child is below and far to the side. Without a rotation, the edge uses the bottom of the parent.
    const child = { x: 400, y: 300, w: 200, h: 60 }
    const level = edgePath({ kind: 'curved', bend: null }, flat, child)
    const turned = edgePath({ kind: 'curved', bend: null }, flat, { ...child, rotation: 30 })
    expect(level.start).toEqual({ x: 100, y: 60 })
    expect(turned.start.x).toBeCloseTo(100)
    expect(turned.start.y).toBeCloseTo(60)
  })
})

describe('edge geometry', () => {
  const parent: Box = { x: 0, y: 0, w: 200, h: 60 }
  const child: Box = { x: 100, y: 300, w: 200, h: 60 }
  const edge: Pick<GoalEdge, 'kind' | 'bend'> = { kind: 'curved', bend: null }

  it('puts the border point on the border', () => {
    const p = borderPoint(parent, { x: 100, y: 500 })
    expect(p).toEqual({ x: 100, y: 60 })
    const q = borderPoint(parent, { x: 900, y: 30 })
    expect(q).toEqual({ x: 200, y: 30 })
  })

  it('connects the bottom of the parent to the top of the child when there is no bend', () => {
    const path = edgePath(edge, parent, child)
    expect(path.start).toEqual({ x: 100, y: 60 })
    expect(path.end).toEqual({ x: 200, y: 300 })
  })

  it('changes a point to a bend and back', () => {
    const p = { x: 310, y: 140 }
    const bend = bendFromPoint(center(parent), center(child), p)
    const back = bendPoint(center(parent), center(child), bend)
    expect(back.x).toBeCloseTo(p.x)
    expect(back.y).toBeCloseTo(p.y)
  })

  it('draws the curve through the bend point', () => {
    const p = { x: 310, y: 140 }
    const bend = bendFromPoint(center(parent), center(child), p)
    const path = edgePath({ kind: 'curved', bend }, parent, child)
    expect(path.mid.x).toBeCloseTo(p.x)
    expect(path.mid.y).toBeCloseTo(p.y)
  })

  it('keeps the shape of the bend when a node moves', () => {
    const bend = bendFromPoint(center(parent), center(child), { x: 310, y: 140 })
    // The child moves to twice the distance in the same direction.
    const c0 = center(parent)
    const c1 = center(child)
    const far: Box = { ...child, x: child.x + (c1.x - c0.x), y: child.y + (c1.y - c0.y) }
    const before = edgePath({ kind: 'curved', bend }, parent, child).mid
    const after = edgePath({ kind: 'curved', bend }, parent, far).mid
    // The bend point is at the same fraction of the line, thus its offset is twice as large.
    expect(after.x - c0.x).toBeCloseTo((before.x - c0.x) * 2)
    expect(after.y - c0.y).toBeCloseTo((before.y - c0.y) * 2)
  })

  it('edgeCurve matches edgePath endpoints and samples across kinds', () => {
    const cases: Pick<GoalEdge, 'kind' | 'bend'>[] = [
      { kind: 'curved', bend: null },
      { kind: 'straight', bend: null },
      { kind: 'elbow', bend: null },
      { kind: 'curved', bend: { along: 0.5, perp: 0.25 } },
    ]
    for (const c of cases) {
      for (const organic of [false, true]) {
        const full = edgePath(c, parent, child, organic)
        const fast = edgeCurve(c, parent, child, organic)
        expect(fast.start).toEqual(full.start)
        expect(fast.end).toEqual(full.end)
        for (const t of [0, 0.25, 0.5, 0.75, 1]) {
          expect(fast.pointAt(t).x).toBeCloseTo(full.pointAt(t).x, 6)
          expect(fast.pointAt(t).y).toBeCloseTo(full.pointAt(t).y, 6)
        }
      }
    }
  })
})

describe('tidy layout', () => {
  it('puts each parent above its children', () => {
    for (const e of Object.values(doc.edges)) {
      expect(doc.nodes[e.parent].y + doc.nodes[e.parent].h).toBeLessThan(doc.nodes[e.child].y)
    }
  })

  it('does not put a node on a different node', () => {
    const nodes = Object.values(doc.nodes)
    for (const a of nodes) for (const b of nodes) if (a.id < b.id) expect(boxesOverlap(a, b)).toBe(false)
  })

  it('arranges a part of the graph and keeps its top left corner', () => {
    const ids = branchOf(doc, 'hunger')
    const moved = applyPositions(doc, { foodbank: { x: 5000, y: 5000 } })
    const positions = tidy(moved, { ids })
    expect(Object.keys(positions).sort()).toEqual([...ids].sort())
    const minX = Math.min(...ids.map((id) => moved.nodes[id].x))
    expect(Math.min(...Object.values(positions).map((p) => p.x))).toBe(minX)
  })
})

describe('file format', () => {
  it('is the same after export and import', () => {
    const text = JSON.stringify(doc)
    expect(JSON.parse(text)).toEqual(doc)
    expect(problemsOf(JSON.parse(text))).toEqual([])
  })
})

describe('the Maslow example', () => {
  it('is a valid graph: one root, six levels, many shared actions', async () => {
    const { maslowDocument } = await import('./maslow')
    const m = maslowDocument()
    expect(problemsOf(m)).toEqual([])
    expect(roots(m)).toEqual(['life'])
    expect(m.edges['life-beyond']).toBeTruthy()
    expect(Object.keys(m.nodes).length).toBeGreaterThan(70)
    const parents = new Map<string, number>()
    for (const e of Object.values(m.edges)) parents.set(e.child, (parents.get(e.child) ?? 0) + 1)
    expect([...parents.values()].filter((n) => n > 1).length).toBeGreaterThanOrEqual(10)
  })

  it('can be laid out as a tree with no overlaps', async () => {
    const { maslowDocument } = await import('./maslow')
    const m = maslowDocument()
    const laid = applyPositions(m, growTree(m))
    const boxes = Object.values(laid.nodes)
    let overlaps = 0
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) if (boxesOverlap(boxes[i], boxes[j])) overlaps++
    expect(overlaps).toBe(0)
  })
})

describe('the focus view', () => {
  const load = async () => (await import('./maslow')).maslowDocument()
  it('path: all ancestors through each parent, and the descendants to n levels', async () => {
    const m = await load()
    const f = focusOf(m, { up: 'running-club', down: 'running-club' }, 'path', 2)
    // The running club has three parents: move, friends and community.
    for (const id of ['running-club', 'move', 'friends', 'community', 'body', 'belong', 'life']) expect(f.nodes.has(id)).toBe(true)
    expect(f.nodes.has('sleep')).toBe(false)
    expect(f.edges.has('move-running-club')).toBe(true)
    expect(f.edges.has('life-body')).toBe(true)
    expect(f.edges.has('body-sleep')).toBe(false)
  })
  it('path: the descendants stop at n levels, the ancestors do not', async () => {
    const m = await load()
    const one = focusOf(m, { up: 'body', down: 'body' }, 'path', 1)
    expect(one.nodes.has('sleep')).toBe(true)
    expect(one.nodes.has('lights-out')).toBe(false)
    expect(one.nodes.has('life')).toBe(true)
    expect(focusOf(m, { up: 'body', down: 'body' }, 'path', 0).nodes.has('lights-out')).toBe(true)
  })
  it('up, down and near use n levels', async () => {
    const m = await load()
    const up = focusOf(m, { up: 'lights-out', down: 'lights-out' }, 'up', 1)
    expect([...up.nodes].sort()).toEqual(['lights-out', 'promises', 'sleep'])
    const down = focusOf(m, { up: 'sleep', down: 'sleep' }, 'down', 1)
    expect(down.nodes.has('body')).toBe(false)
    expect(down.nodes.has('caffeine')).toBe(true)
    const near = focusOf(m, { up: 'sleep', down: 'sleep' }, 'near', 2)
    // Two steps: up to body, then down to its other children (the siblings of sleep).
    expect(near.nodes.has('food')).toBe(true)
    expect(near.nodes.has('promises')).toBe(true)
    expect(near.nodes.has('esteem')).toBe(false)
  })
  it('an edge that skips the focus is dimmed', () => {
    const g = { nodes: { a: {}, b: {}, c: {} }, edges: { ab: { id: 'ab', parent: 'a', child: 'b' }, bc: { id: 'bc', parent: 'b', child: 'c' }, ac: { id: 'ac', parent: 'a', child: 'c' } } }
    const f = focusOf(g, { up: 'b', down: 'b' }, 'path', 0)
    expect([...f.nodes].sort()).toEqual(['a', 'b', 'c'])
    expect(f.edges.has('ac')).toBe(false)
  })
  it('a selected edge focuses the chain through it', async () => {
    const m = await load()
    const f = focusOf(m, { up: 'sleep', down: 'caffeine', edge: 'sleep-caffeine' }, 'path', 0)
    expect(f.nodes.has('life')).toBe(true)
    expect(f.nodes.has('lights-out')).toBe(false)
    expect(f.edges.has('sleep-caffeine')).toBe(true)
  })
})

describe('levels', () => {
  it('a root is level 1; an item with more parents is below the lowest one', async () => {
    const m = (await import('./maslow')).maslowDocument()
    const level = levelsOf(m)
    expect(level.life).toBe(1)
    expect(level.body).toBe(2)
    expect(level.sleep).toBe(3)
    expect(level['lights-out']).toBe(4)
    // The running club is under "move" (level 3) and under "community" (level 3).
    expect(level['running-club']).toBe(4)
    // "skills" is under safety (2) and under esteem (2): level 3. "course" is under skills: 4.
    expect(level.course).toBe(4)
  })
})
