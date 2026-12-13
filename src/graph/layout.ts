// The Tidy layout. A layered layout (dagre) is necessary because a node can have many parents.

import dagre from '@dagrejs/dagre'
import { boundsOf, boxesOverlap, edgePath, shownBox } from './geometry'
import type { Box, GoalDocument, GoalEdge, Id, Point } from './model'
import { leafLoads, mainEdges } from './rules'

export interface TidyOptions {
  /** The nodes to arrange. No value: all nodes. */
  ids?: Id[]
  gapX?: number
  gapY?: number
}

/**
 * Calculates new positions (top left corner) for the nodes.
 * Roots go to the top. A partial set stays at the top left corner that it had.
 */
export function tidy(input: GoalDocument, options: TidyOptions = {}): Record<Id, Point> {
  // A turned node takes the space of its level bounding box.
  const doc = asShown(input)
  const ids = (options.ids ?? Object.keys(doc.nodes)).filter((id) => doc.nodes[id])
  if (ids.length === 0) return {}
  const inSet = new Set(ids)
  const rankdir = doc.settings.direction === 'right' ? 'LR' : doc.settings.direction === 'up' ? 'BT' : 'TB'

  const g = new dagre.graphlib.Graph()
  g.setGraph({ rankdir, nodesep: options.gapX ?? 40, ranksep: options.gapY ?? 90, marginx: 0, marginy: 0 })
  g.setDefaultEdgeLabel(() => ({}))
  // A stable sequence gives the same result each time: left to right as on the canvas.
  const ordered = [...ids].sort((a, b) => doc.nodes[a].x - doc.nodes[b].x || doc.nodes[a].y - doc.nodes[b].y)
  for (const id of ordered) g.setNode(id, { width: doc.nodes[id].w, height: doc.nodes[id].h })
  const withParent = new Set<Id>()
  for (const e of Object.values(doc.edges)) {
    if (inSet.has(e.parent) && inSet.has(e.child)) {
      g.setEdge(e.parent, e.child)
      withParent.add(e.child)
    }
  }
  // All roots go on one line. A node that you cannot see, with an edge to each root, does this.
  // Without it, a root with a short branch can get the level of the middle goals of a different root.
  const TOP = ' top'
  const tops = ordered.filter((id) => !withParent.has(id))
  if (tops.length > 1) {
    g.setNode(TOP, { width: 1, height: 1 })
    // A large weight keeps each of these edges at the shortest length: one level.
    for (const id of tops) g.setEdge(TOP, id, { weight: 1000 })
  }
  dagre.layout(g)

  const before = boundsOf(ids.map((id) => doc.nodes[id])) as { x: number; y: number }
  const raw: Record<Id, Point> = {}
  for (const id of ids) {
    const n = g.node(id)
    raw[id] = { x: n.x - doc.nodes[id].w / 2, y: n.y - doc.nodes[id].h / 2 }
  }
  if (rankdir !== 'LR') keepOrder(ids, raw, doc)
  const minX = Math.min(...ids.map((id) => raw[id].x))
  const minY = Math.min(...ids.map((id) => raw[id].y))
  const out: Record<Id, Point> = {}
  for (const id of ids) {
    out[id] = fromShown(input, id, raw[id].x - minX + before.x, raw[id].y - minY + before.y)
  }
  return out
}

/**
 * The layered layout can change the left-to-right order of the nodes on a level. The owner
 * remembers where items are, so each level gets back the order that it had before Tidy, if
 * that order does not add edge crossings and does not make the edges much longer.
 * `raw` (top left corners) changes in place.
 */
function keepOrder(ids: Id[], raw: Record<Id, Point>, doc: GoalDocument) {
  const inSet = new Set(ids)
  const mid = (id: Id) => raw[id].x + doc.nodes[id].w / 2
  const levels = new Map<number, Id[]>()
  for (const id of ids) {
    const y = Math.round(raw[id].y + doc.nodes[id].h / 2)
    levels.set(y, [...(levels.get(y) ?? []), id])
  }
  const levelOf = new Map<Id, number>()
  for (const [y, members] of levels) for (const id of members) levelOf.set(id, y)
  const links = Object.values(doc.edges).filter((e) => inSet.has(e.parent) && inSet.has(e.child))
  const crossings = () => {
    let count = 0
    for (let i = 0; i < links.length; i++) {
      for (let j = i + 1; j < links.length; j++) {
        const [e, f] = [links[i], links[j]]
        if (e.parent === f.parent || e.child === f.child || e.parent === f.child || e.child === f.parent) continue
        const [ep, ec, fp, fc] = [e.parent, e.child, f.parent, f.child].map((id) => levelOf.get(id))
        if (ep !== fp || ec !== fc) continue
        if ((mid(e.parent) - mid(f.parent)) * (mid(e.child) - mid(f.child)) < 0) count++
      }
    }
    return count
  }
  // The total sideways length of the edges. A new order must not make the edges much longer.
  const spread = () => links.reduce((sum, e) => sum + Math.abs(mid(e.parent) - mid(e.child)), 0)
  for (const members of [...levels.entries()].sort((a, b) => a[0] - b[0]).map(([, m]) => m)) {
    if (members.length < 2) continue
    // Only nodes of one width can change places: then no node can overlap a different one.
    if (new Set(members.map((id) => doc.nodes[id].w)).size > 1) continue
    const slots = [...members].sort((a, b) => mid(a) - mid(b))
    const wanted = [...members].sort((a, b) => doc.nodes[a].x - doc.nodes[b].x)
    if (wanted.every((id, i) => id === slots[i])) continue
    const before = crossings()
    const length = spread()
    const saved = members.map((id) => raw[id].x)
    const xs = slots.map((id) => raw[id].x)
    wanted.forEach((id, i) => (raw[id] = { ...raw[id], x: xs[i] }))
    if (crossings() > before || spread() > length * 1.1 + 1) members.forEach((id, i) => (raw[id] = { ...raw[id], x: saved[i] }))
  }
}

const radians = (degrees: number): number => (degrees * Math.PI) / 180

/**
 * Moves boxes apart until no two of them overlap. `centres` changes in place.
 * The box of `fixed` does not move.
 */
function separate(ids: Id[], centres: Record<Id, Point>, doc: GoalDocument, fixed: Id, gapX = 30, gapY = 24) {
  for (let round = 0; round < 500; round++) {
    let moved = false
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        const a = ids[i]
        const b = ids[j]
        const dx = centres[b].x - centres[a].x
        const dy = centres[b].y - centres[a].y
        const overX = (doc.nodes[a].w + doc.nodes[b].w) / 2 + gapX - Math.abs(dx)
        const overY = (doc.nodes[a].h + doc.nodes[b].h) / 2 + gapY - Math.abs(dy)
        if (overX <= 0 || overY <= 0) continue
        moved = true
        // The shorter move has priority. A box is wide, thus a vertical move is usually shorter.
        const alongX = overX < overY
        const amount = (alongX ? overX : overY) + 1
        const sign = (alongX ? dx : dy) >= 0 ? 1 : -1
        const shareA = a === fixed ? 0 : b === fixed ? 1 : 0.5
        const key = alongX ? 'x' : 'y'
        centres[a] = { ...centres[a], [key]: centres[a][key] - sign * amount * shareA }
        centres[b] = { ...centres[b], [key]: centres[b][key] + sign * amount * (1 - shareA) }
      }
    }
    if (!moved) return
  }
}

/**
 * Calculates positions that give the graph the shape of a tree: each root is the foot of
 * a tree, and its branches go out as a fan. The main branches give the structure
 * (see `mainEdges`). More than one root gives more than one tree, side by side.
 */
export function growTree(input: GoalDocument): Record<Id, Point> {
  const doc = asShown(input)
  const ids = Object.keys(doc.nodes)
  if (ids.length === 0) return {}
  const main = mainEdges(doc)
  const loads = leafLoads(doc, main)
  const byPlace = (a: Id, b: Id) => doc.nodes[a].x - doc.nodes[b].x || doc.nodes[a].y - doc.nodes[b].y || (a < b ? -1 : 1)
  const kids = new Map<Id, Id[]>()
  const hasParent = new Set<Id>()
  for (const e of Object.values(doc.edges)) {
    if (!main.has(e.id) || !doc.nodes[e.parent] || !doc.nodes[e.child]) continue
    kids.set(e.parent, [...(kids.get(e.parent) ?? []), e.child])
    hasParent.add(e.child)
  }
  for (const list of kids.values()) list.sort(byPlace)

  // Each tree grows up from its root at (0, 0). y is negative above the root.
  const trees = ids
    .filter((id) => !hasParent.has(id))
    .sort(byPlace)
    .map((root) => {
      const centres: Record<Id, Point> = {}
      const members: Id[] = []
      const place = (id: Id, at: Point, angle: number, spread: number, depth: number) => {
        centres[id] = at
        members.push(id)
        const children = kids.get(id) ?? []
        if (children.length === 0) return
        const total = children.reduce((sum, k) => sum + loads[k], 0)
        let from = angle - spread / 2
        const fan = children.map((k) => {
          const part = (spread * loads[k]) / total
          const direction = from + part / 2
          from += part
          return { k, direction, part }
        })
        let gap = Infinity
        for (let i = 1; i < fan.length; i++) gap = Math.min(gap, fan[i].direction - fan[i - 1].direction)
        // A longer branch gives the children room, because a node is wide.
        const reach = fan.length === 1 ? 200 : Math.min(400, Math.max(210, 250 / radians(gap)))
        fan.forEach(({ k, direction, part }, i) => {
          const isLeaf = (kids.get(k) ?? []).length === 0
          // Each second leaf is nearer, so that the leaves do not make a flat line.
          const length = reach * (isLeaf && fan.length > 1 && i % 2 === 1 ? 0.78 : 1) * (depth === 0 ? 1 : 0.9)
          const to = { x: at.x + length * Math.sin(radians(direction)), y: at.y - length * Math.cos(radians(direction)) }
          place(k, to, direction, Math.min(110, Math.max(50, part * 1.2)), depth + 1)
        })
      }
      place(root, { x: 0, y: 0 }, 0, Math.min(150, 36 + 30 * loads[root]), 0)
      separate(members, centres, doc, root)
      return { members, centres }
    })

  // The trees go side by side, with their roots on one line.
  const down = doc.settings.direction === 'down'
  const raw: Record<Id, Point> = {}
  let cursor = 0
  for (const tree of trees) {
    const left = Math.min(...tree.members.map((id) => tree.centres[id].x - doc.nodes[id].w / 2))
    const right = Math.max(...tree.members.map((id) => tree.centres[id].x + doc.nodes[id].w / 2))
    for (const id of tree.members) {
      const c = tree.centres[id]
      raw[id] = { x: c.x - left + cursor - doc.nodes[id].w / 2, y: (down ? -c.y : c.y) - doc.nodes[id].h / 2 }
    }
    cursor += right - left + 170
  }

  const before = boundsOf(ids.map((id) => doc.nodes[id])) as { x: number; y: number }
  const minX = Math.min(...ids.map((id) => raw[id].x))
  const minY = Math.min(...ids.map((id) => raw[id].y))
  const out: Record<Id, Point> = {}
  for (const id of ids) out[id] = fromShown(input, id, raw[id].x - minX + before.x, raw[id].y - minY + before.y)
  return out
}

/** The document with each turned node replaced by its level bounding box, for the layouts. */
function asShown(doc: GoalDocument): GoalDocument {
  if (!Object.values(doc.nodes).some((n) => n.rotation)) return doc
  const nodes: GoalDocument['nodes'] = {}
  for (const n of Object.values(doc.nodes)) nodes[n.id] = n.rotation ? { ...n, ...shownBox(n), rotation: undefined } : n
  return { ...doc, nodes }
}

/** The top left corner of a node whose level bounding box has its top left corner at (x, y). */
function fromShown(doc: GoalDocument, id: Id, x: number, y: number): Point {
  const node = doc.nodes[id]
  if (!node.rotation) return { x: Math.round(x), y: Math.round(y) }
  const shown = shownBox(node)
  return { x: Math.round(x + (shown.w - node.w) / 2), y: Math.round(y + (shown.h - node.h) / 2) }
}

/**
 * An edge must not go through a node that is not one of its two ends: that looks as if
 * the edge is related to that node. An edge with no bend of its own gets a bend that
 * takes it around such nodes, if one of some simple bends does that.
 * A bend that you made by hand stays.
 */
export function routeEdges(doc: GoalDocument, organic: boolean): GoalDocument {
  const boxes = Object.values(doc.nodes).map((n) => ({ ...shownBox(n), id: n.id }))
  const edges = { ...doc.edges }
  for (const edge of Object.values(doc.edges)) {
    const parent = doc.nodes[edge.parent]
    const child = doc.nodes[edge.child]
    if (!parent || !child || (edge.bend && !edge.bend.auto)) continue
    const others = boxes.filter((b) => b.id !== edge.parent && b.id !== edge.child)
    // The number of nodes that the edge goes through, with a small space around each node.
    const crossings = (bend: GoalEdge['bend']) => {
      const path = edgePath({ ...edge, bend }, parent, child, organic)
      const hit = new Set<Id>()
      for (let t = 0.03; t < 0.98; t += 0.02) {
        const p = path.pointAt(t)
        for (const b of others) if (p.x > b.x - 8 && p.x < b.x + b.w + 8 && p.y > b.y - 8 && p.y < b.y + b.h + 8) hit.add(b.id)
      }
      return hit.size
    }
    // A curve that goes past an end and turns back makes a hook at that end. Such a bend is not used.
    // From the middle of a good curve, each step goes nearer to each end.
    const hooks = (bend: { along: number; perp: number }) => {
      const path = edgePath({ ...edge, bend }, parent, child, organic)
      const away = (t: number, end: Point) => Math.hypot(path.pointAt(t).x - end.x, path.pointAt(t).y - end.y)
      for (let t = 0.5; t < 0.96; t += 0.05) if (away(t + 0.05, path.end) > away(t, path.end) + 1) return true
      for (let t = 0.5; t > 0.04; t -= 0.05) if (away(t - 0.05, path.start) > away(t, path.start) + 1) return true
      return false
    }
    let best: GoalEdge['bend'] = null
    let least = crossings(null) * 1000
    // The smallest bend that is clear of the nodes is the best one.
    search: for (const perp of [0.08, 0.16, 0.24, 0.32, 0.4, 0.5, 0.6]) {
      for (const along of [0.5, 0.7, 0.3]) {
        for (const side of [1, -1]) {
          if (least < 1000) break search
          const bend = { along, perp: perp * side, auto: true }
          if (hooks(bend)) continue
          const cost = crossings(bend) * 1000 + perp * 100
          if (cost < least) {
            least = cost
            best = bend
          }
        }
      }
    }
    if (best !== edge.bend) edges[edge.id] = { ...edge, bend: best }
  }
  return { ...doc, edges }
}

/**
 * Puts each text card on a free part of its edge: not on a node, and not on a different card.
 * Use this after a layout that moves all nodes, because the old card positions do not apply.
 */
export function placeCards(doc: GoalDocument, organic: boolean): GoalDocument {
  const taken: Box[] = Object.values(doc.nodes)
  const edges = { ...doc.edges }
  // Points along each edge. A reason must not cover a different edge: then it seems to be its reason.
  const lines = new Map<Id, Point[]>()
  for (const edge of Object.values(doc.edges)) {
    const parent = doc.nodes[edge.parent]
    const child = doc.nodes[edge.child]
    if (!parent || !child) continue
    const path = edgePath(edge, parent, child, organic)
    const points: Point[] = []
    for (let t = 0.04; t < 0.97; t += 0.03) points.push(path.pointAt(t))
    lines.set(edge.id, points)
  }
  const onOtherEdge = (box: Box, own: Id) => {
    for (const [id, points] of lines) {
      if (id === own) continue
      for (const p of points) if (p.x > box.x - 4 && p.x < box.x + box.w + 4 && p.y > box.y - 4 && p.y < box.y + box.h + 4) return true
    }
    return false
  }
  for (const edge of Object.values(doc.edges).sort((a, b) => (a.id < b.id ? -1 : 1))) {
    const parent = doc.nodes[edge.parent]
    const child = doc.nodes[edge.child]
    if (!edge.card || !parent || !child) continue
    const path = edgePath(edge, parent, child, organic)
    const height = 48
    let best: Box | null = null
    let fallback: Box | null = null
    // First on the edge. If no part of the edge is free, then adjacent to it: above, below, left or right.
    const near: [number, number][] = [[0, 0], [0, -46], [0, 46], [-100, 0], [100, 0], [0, -84], [0, 84], [-110, -46], [110, -46], [-110, 46], [110, 46], [-190, 0], [190, 0]]
    search: for (const [shift, lift] of near) {
      for (const t of [0.62, 0.5, 0.72, 0.4, 0.82, 0.3, 0.2, 0.9]) {
        const p = path.pointAt(t)
        const box = { x: p.x + shift - edge.card.w / 2, y: p.y + lift - height / 2, w: edge.card.w, h: height }
        if (taken.every((other) => !boxesOverlap(box, other, 6))) {
          // The best place is also clear of the other edges. If there is no such place,
          // the first place that is clear of the nodes and the other reasons is used.
          if (!onOtherEdge(box, edge.id)) {
            best = box
            break search
          }
          fallback ??= box
        }
      }
    }
    const box = best ?? fallback ?? { x: path.anchor.x - edge.card.w / 2, y: path.anchor.y - height / 2, w: edge.card.w, h: height }
    taken.push(box)
    const dx = Math.round(box.x + box.w / 2 - path.anchor.x)
    const dy = Math.round(box.y + box.h / 2 - path.anchor.y)
    edges[edge.id] = { ...edge, card: { ...edge.card, dx, dy } }
  }
  return { ...doc, edges }
}

export function applyPositions(doc: GoalDocument, positions: Record<Id, Point>): GoalDocument {
  const nodes = { ...doc.nodes }
  for (const [id, p] of Object.entries(positions)) {
    if (nodes[id]) nodes[id] = { ...nodes[id], x: p.x, y: p.y }
  }
  return { ...doc, nodes }
}
