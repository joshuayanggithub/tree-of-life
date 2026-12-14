// The Tidy layout. A layered layout (dagre) is necessary because a node can have many parents.

import dagre from '@dagrejs/dagre'
import { boundsOf, edgeCurve, edgePath, shownBox } from './geometry'
import type { EdgeCurve } from './geometry'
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
  const mid = (id: Id) => raw[id].x + doc.nodes[id].w * 0.5
  const levels = new Map<number, Id[]>()
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i]
    const y = Math.round(raw[id].y + doc.nodes[id].h * 0.5)
    let list = levels.get(y)
    if (!list) levels.set(y, (list = []))
    list.push(id)
  }
  const levelOf = new Map<Id, number>()
  for (const [y, members] of levels) {
    for (let i = 0; i < members.length; i++) levelOf.set(members[i], y)
  }
  const links: GoalEdge[] = []
  const buckets = new Map<string, GoalEdge[]>()
  const bucketsByLevel = new Map<number, GoalEdge[][]>()
  const linksByLevel = new Map<number, GoalEdge[]>()
  let totalSpread = 0
  for (const key in doc.edges) {
    const e = doc.edges[key]
    if (!inSet.has(e.parent) || !inSet.has(e.child)) continue
    links.push(e)
    totalSpread += Math.abs(mid(e.parent) - mid(e.child))
    const ep = levelOf.get(e.parent)!
    const ec = levelOf.get(e.child)!
    const bKey = `${ep}:${ec}`
    let bucket = buckets.get(bKey)
    if (!bucket) {
      bucket = []
      buckets.set(bKey, bucket)
      let bp = bucketsByLevel.get(ep)
      if (!bp) bucketsByLevel.set(ep, (bp = []))
      bp.push(bucket)
      if (ec !== ep) {
        let bc = bucketsByLevel.get(ec)
        if (!bc) bucketsByLevel.set(ec, (bc = []))
        bc.push(bucket)
      }
    }
    bucket.push(e)
    let lp = linksByLevel.get(ep)
    if (!lp) linksByLevel.set(ep, (lp = []))
    lp.push(e)
    if (ec !== ep) {
      let lc = linksByLevel.get(ec)
      if (!lc) linksByLevel.set(ec, (lc = []))
      lc.push(e)
    }
  }
  const crossingsIn = (relevant: GoalEdge[][] | undefined) => {
    if (!relevant) return 0
    let count = 0
    for (let b = 0; b < relevant.length; b++) {
      const list = relevant[b]
      const len = list.length
      for (let i = 0; i < len; i++) {
        const e = list[i]
        const emp = mid(e.parent)
        const emc = mid(e.child)
        for (let j = i + 1; j < len; j++) {
          const f = list[j]
          if (e.parent === f.parent || e.child === f.child || e.parent === f.child || e.child === f.parent) continue
          if ((emp - mid(f.parent)) * (emc - mid(f.child)) < 0) count++
        }
      }
    }
    return count
  }
  const spreadIn = (relevant: GoalEdge[] | undefined) => {
    if (!relevant) return 0
    let sum = 0
    for (let i = 0; i < relevant.length; i++) {
      const e = relevant[i]
      sum += Math.abs(mid(e.parent) - mid(e.child))
    }
    return sum
  }
  const sortedLevels = [...levels.entries()].sort((a, b) => a[0] - b[0])
  for (let li = 0; li < sortedLevels.length; li++) {
    const [y, members] = sortedLevels[li]
    if (members.length < 2) continue
    // Only nodes of one width can change places: then no node can overlap a different one.
    const w0 = doc.nodes[members[0]].w
    let sameWidth = true
    for (let i = 1; i < members.length; i++) {
      if (doc.nodes[members[i]].w !== w0) {
        sameWidth = false
        break
      }
    }
    if (!sameWidth) continue
    const slots = [...members].sort((a, b) => mid(a) - mid(b))
    const wanted = [...members].sort((a, b) => doc.nodes[a].x - doc.nodes[b].x)
    if (wanted.every((id, i) => id === slots[i])) continue
    const relBuckets = bucketsByLevel.get(y)
    const relLinks = linksByLevel.get(y)
    const before = crossingsIn(relBuckets)
    const incBefore = spreadIn(relLinks)
    const saved = members.map((id) => raw[id].x)
    const xs = slots.map((id) => raw[id].x)
    for (let i = 0; i < wanted.length; i++) raw[wanted[i]] = { x: xs[i], y: raw[wanted[i]].y }
    const incAfter = spreadIn(relLinks)
    const nextSpread = totalSpread - incBefore + incAfter
    if (crossingsIn(relBuckets) > before || nextSpread > totalSpread * 1.1 + 1) {
      for (let i = 0; i < members.length; i++) raw[members[i]] = { x: saved[i], y: raw[members[i]].y }
    } else {
      totalSpread = nextSpread
    }
  }
}

const radians = (degrees: number): number => (degrees * Math.PI) / 180

/**
 * Moves boxes apart until no two of them overlap. `centres` changes in place.
 * The box of `fixed` does not move.
 */
function separate(ids: Id[], centres: Record<Id, Point>, doc: GoalDocument, fixed: Id, gapX = 30, gapY = 24) {
  const n = ids.length
  if (n < 2) return
  const cx = new Float64Array(n)
  const cy = new Float64Array(n)
  const hw = new Float64Array(n)
  const hh = new Float64Array(n)
  let fixedIdx = -1
  for (let i = 0; i < n; i++) {
    const id = ids[i]
    if (id === fixed) fixedIdx = i
    const c = centres[id]
    const node = doc.nodes[id]
    cx[i] = c.x
    cy[i] = c.y
    hw[i] = node.w * 0.5
    hh[i] = node.h * 0.5
  }
  for (let round = 0; round < 500; round++) {
    let moved = false
    for (let i = 0; i < n; i++) {
      let cxi = cx[i]
      let cyi = cy[i]
      const hwi = hw[i] + gapX
      const hhi = hh[i] + gapY
      const iFixed = i === fixedIdx
      for (let j = i + 1; j < n; j++) {
        const dx = cx[j] - cxi
        const overX = hwi + hw[j] - (dx < 0 ? -dx : dx)
        if (overX <= 0) continue
        const dy = cy[j] - cyi
        const overY = hhi + hh[j] - (dy < 0 ? -dy : dy)
        if (overY <= 0) continue
        moved = true
        // The shorter move has priority. A box is wide, thus a vertical move is usually shorter.
        const shareA = iFixed ? 0 : j === fixedIdx ? 1 : 0.5
        if (overX < overY) {
          const step = (dx >= 0 ? 1 : -1) * (overX + 1)
          cxi -= step * shareA
          cx[j] += step * (1 - shareA)
        } else {
          const step = (dy >= 0 ? 1 : -1) * (overY + 1)
          cyi -= step * shareA
          cy[j] += step * (1 - shareA)
        }
      }
      cx[i] = cxi
      cy[i] = cyi
    }
    if (!moved) break
  }
  for (let i = 0; i < n; i++) centres[ids[i]] = { x: cx[i], y: cy[i] }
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
  const paddedBoxes: { id: Id; x0: number; y0: number; x1: number; y1: number }[] = []
  for (const id in doc.nodes) {
    const b = shownBox(doc.nodes[id])
    paddedBoxes.push({ id, x0: b.x - 8, y0: b.y - 8, x1: b.x + b.w + 8, y1: b.y + b.h + 8 })
  }
  const boxCount = paddedBoxes.length
  const sampleTs: number[] = []
  for (let t = 0.03; t < 0.98; t += 0.02) sampleTs.push(t)
  const sampleCount = sampleTs.length
  const sx = new Float64Array(sampleCount)
  const sy = new Float64Array(sampleCount)

  const edges = { ...doc.edges }
  for (const edgeId in doc.edges) {
    const edge = doc.edges[edgeId]
    const parent = doc.nodes[edge.parent]
    const child = doc.nodes[edge.child]
    if (!parent || !child || (edge.bend && !edge.bend.auto)) continue
    const pId = edge.parent
    const cId = edge.child

    // The number of nodes that the edge goes through, with a small space around each node.
    const crossings = (path: EdgeCurve, limit: number) => {
      let minX = Infinity
      let minY = Infinity
      let maxX = -Infinity
      let maxY = -Infinity
      for (let i = 0; i < sampleCount; i++) {
        const p = path.pointAt(sampleTs[i])
        sx[i] = p.x
        sy[i] = p.y
        if (p.x < minX) minX = p.x
        if (p.x > maxX) maxX = p.x
        if (p.y < minY) minY = p.y
        if (p.y > maxY) maxY = p.y
      }
      let hits = 0
      for (let b = 0; b < boxCount; b++) {
        const box = paddedBoxes[b]
        if (box.id === pId || box.id === cId) continue
        if (maxX <= box.x0 || minX >= box.x1 || maxY <= box.y0 || minY >= box.y1) continue
        for (let i = 0; i < sampleCount; i++) {
          const px = sx[i]
          const py = sy[i]
          if (px > box.x0 && px < box.x1 && py > box.y0 && py < box.y1) {
            hits++
            if (hits >= limit) return hits
            break
          }
        }
      }
      return hits
    }
    // A curve that goes past an end and turns back makes a hook at that end. Such a bend is not used.
    // From the middle of a good curve, each step goes nearer to each end.
    const hooks = (path: EdgeCurve) => {
      const end = path.end
      const start = path.start
      const midPt = path.pointAt(0.5)
      let prev = Math.hypot(midPt.x - end.x, midPt.y - end.y)
      for (let t = 0.5; t < 0.96; t += 0.05) {
        const q = path.pointAt(t + 0.05)
        const next = Math.hypot(q.x - end.x, q.y - end.y)
        if (next > prev + 1) return true
        prev = next
      }
      prev = Math.hypot(midPt.x - start.x, midPt.y - start.y)
      for (let t = 0.5; t > 0.04; t -= 0.05) {
        const q = path.pointAt(t - 0.05)
        const next = Math.hypot(q.x - start.x, q.y - start.y)
        if (next > prev + 1) return true
        prev = next
      }
      return false
    }
    let best: GoalEdge['bend'] = null
    const basePath = edgeCurve({ kind: edge.kind, bend: null, parentPin: edge.parentPin, childPin: edge.childPin }, parent, child, organic)
    let least = crossings(basePath, Infinity) * 1000
    // The smallest bend that is clear of the nodes is the best one.
    search: for (const perp of [0.08, 0.16, 0.24, 0.32, 0.4, 0.5, 0.6]) {
      for (const along of [0.5, 0.7, 0.3]) {
        for (const side of [1, -1]) {
          if (least < 1000) break search
          const bend = { along, perp: perp * side, auto: true }
          const path = edgeCurve({ kind: edge.kind, bend, parentPin: edge.parentPin, childPin: edge.childPin }, parent, child, organic)
          if (hooks(path)) continue
          const maxHits = Math.ceil((least - perp * 100) / 1000)
          const hitCount = crossings(path, maxHits)
          const cost = hitCount * 1000 + perp * 100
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
  const taken: { x: number; y: number; r: number; b: number }[] = []
  for (const id in doc.nodes) {
    const s = shownBox(doc.nodes[id])
    taken.push({ x: s.x, y: s.y, r: s.x + s.w, b: s.y + s.h })
  }
  const edges = { ...doc.edges }
  // Points along each edge. A reason must not cover a different edge: then it seems to be its reason.
  interface EdgeSamples {
    id: Id
    path: ReturnType<typeof edgePath>
    xs: Float64Array
    ys: Float64Array
    minX: number
    minY: number
    maxX: number
    maxY: number
  }
  const sampleTs: number[] = []
  for (let t = 0.04; t < 0.97; t += 0.03) sampleTs.push(t)
  const sampleLen = sampleTs.length
  const linesList: EdgeSamples[] = []
  const pathById = new Map<Id, ReturnType<typeof edgePath>>()
  for (const edgeId in doc.edges) {
    const edge = doc.edges[edgeId]
    const parent = doc.nodes[edge.parent]
    const child = doc.nodes[edge.child]
    if (!parent || !child) continue
    const path = edgePath(edge, parent, child, organic)
    pathById.set(edge.id, path)
    const xs = new Float64Array(sampleLen)
    const ys = new Float64Array(sampleLen)
    let minX = Infinity
    let minY = Infinity
    let maxX = -Infinity
    let maxY = -Infinity
    for (let i = 0; i < sampleLen; i++) {
      const p = path.pointAt(sampleTs[i])
      xs[i] = p.x
      ys[i] = p.y
      if (p.x < minX) minX = p.x
      if (p.x > maxX) maxX = p.x
      if (p.y < minY) minY = p.y
      if (p.y > maxY) maxY = p.y
    }
    linesList.push({ id: edge.id, path, xs, ys, minX, minY, maxX, maxY })
  }
  const onOtherEdge = (x0: number, y0: number, x1: number, y1: number, own: Id) => {
    const bx0 = x0 - 4
    const by0 = y0 - 4
    const bx1 = x1 + 4
    const by1 = y1 + 4
    for (let i = 0; i < linesList.length; i++) {
      const line = linesList[i]
      if (line.id === own) continue
      if (line.maxX <= bx0 || line.minX >= bx1 || line.maxY <= by0 || line.minY >= by1) continue
      const xs = line.xs
      const ys = line.ys
      for (let j = 0; j < sampleLen; j++) {
        const px = xs[j]
        const py = ys[j]
        if (px > bx0 && px < bx1 && py > by0 && py < by1) return true
      }
    }
    return false
  }
  const overlapsTaken = (x0: number, y0: number, x1: number, y1: number) => {
    const gx0 = x0 - 6
    const gy0 = y0 - 6
    const gx1 = x1 + 6
    const gy1 = y1 + 6
    for (let i = 0; i < taken.length; i++) {
      const o = taken[i]
      if (o.x < gx1 && gx0 < o.r && o.y < gy1 && gy0 < o.b) return true
    }
    return false
  }
  const cardTs = [0.62, 0.5, 0.72, 0.4, 0.82, 0.3, 0.2, 0.9]
  const near: [number, number][] = [[0, 0], [0, -46], [0, 46], [-100, 0], [100, 0], [0, -84], [0, 84], [-110, -46], [110, -46], [-110, 46], [110, 46], [-190, 0], [190, 0]]
  const sortedEdges = Object.values(doc.edges).sort((a, b) => (a.id < b.id ? -1 : 1))
  for (let ei = 0; ei < sortedEdges.length; ei++) {
    const edge = sortedEdges[ei]
    if (!edge.card) continue
    const path = pathById.get(edge.id)
    if (!path) continue
    const w = edge.card.w
    const halfW = w * 0.5
    const height = 48
    const halfH = 24
    const basePts = cardTs.map((t) => path.pointAt(t))
    let best: Box | null = null
    let fallback: Box | null = null
    // First on the edge. If no part of the edge is free, then adjacent to it: above, below, left or right.
    search: for (let ni = 0; ni < near.length; ni++) {
      const [shift, lift] = near[ni]
      for (let ti = 0; ti < basePts.length; ti++) {
        const p = basePts[ti]
        const x0 = p.x + shift - halfW
        const y0 = p.y + lift - halfH
        const x1 = x0 + w
        const y1 = y0 + height
        if (!overlapsTaken(x0, y0, x1, y1)) {
          // The best place is also clear of the other edges. If there is no such place,
          // the first place that is clear of the nodes and the other reasons is used.
          if (!onOtherEdge(x0, y0, x1, y1, edge.id)) {
            best = { x: x0, y: y0, w, h: height }
            break search
          }
          fallback ??= { x: x0, y: y0, w, h: height }
        }
      }
    }
    const box = best ?? fallback ?? { x: path.anchor.x - halfW, y: path.anchor.y - halfH, w, h: height }
    taken.push({ x: box.x, y: box.y, r: box.x + box.w, b: box.y + box.h })
    const dx = Math.round(box.x + halfW - path.anchor.x)
    const dy = Math.round(box.y + halfH - path.anchor.y)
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
