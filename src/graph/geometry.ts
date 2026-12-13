// Geometry of edges: attachment points, the curve from a relative bend, the card position.

import type { Bend, Box, GoalEdge, Pin, Point } from './model'

export const add = (a: Point, b: Point): Point => ({ x: a.x + b.x, y: a.y + b.y })
export const sub = (a: Point, b: Point): Point => ({ x: a.x - b.x, y: a.y - b.y })
export const scale = (a: Point, k: number): Point => ({ x: a.x * k, y: a.y * k })
export const length = (a: Point): number => Math.hypot(a.x, a.y)
export const lerp = (a: Point, b: Point, t: number): Point => add(a, scale(sub(b, a), t))

export function unit(a: Point, fallback: Point = { x: 0, y: 1 }): Point {
  const len = length(a)
  return len < 1e-9 ? fallback : scale(a, 1 / len)
}

export function center(b: Box): Point {
  return { x: b.x + b.w / 2, y: b.y + b.h / 2 }
}

/** A vector after a turn of `degrees` clockwise (the y axis points down). */
export function rotateVec(v: Point, degrees: number): Point {
  if (!degrees) return v
  const a = (degrees * Math.PI) / 180
  const cos = Math.cos(a)
  const sin = Math.sin(a)
  return { x: v.x * cos - v.y * sin, y: v.x * sin + v.y * cos }
}

/** A point after a turn of `degrees` clockwise around `c`. */
export function rotateAround(p: Point, c: Point, degrees: number): Point {
  return degrees ? add(c, rotateVec(sub(p, c), degrees)) : p
}

/**
 * The point where a line from the centre of the box to `toward` crosses the border.
 * For a box with a rotation, the border is the border that shows.
 */
export function borderPoint(b: Box, toward: Point): Point {
  if (b.rotation) {
    const c = center(b)
    const flat = borderPoint({ ...b, rotation: 0 }, rotateAround(toward, c, -b.rotation))
    return rotateAround(flat, c, b.rotation)
  }
  const c = center(b)
  const d = sub(toward, c)
  if (Math.abs(d.x) < 1e-9 && Math.abs(d.y) < 1e-9) return { x: c.x, y: b.y + b.h }
  const kx = Math.abs(d.x) < 1e-9 ? Infinity : b.w / 2 / Math.abs(d.x)
  const ky = Math.abs(d.y) < 1e-9 ? Infinity : b.h / 2 / Math.abs(d.y)
  return add(c, scale(d, Math.min(kx, ky)))
}

/** The point where a line from the centre of the box toward a point crosses the oval in the box. */
export function ovalPoint(b: Box, toward: Point): Point {
  if (b.rotation) {
    const c = center(b)
    const flat = ovalPoint({ ...b, rotation: 0 }, rotateAround(toward, c, -b.rotation))
    return rotateAround(flat, c, b.rotation)
  }
  const c = center(b)
  const d = sub(toward, c)
  if (Math.abs(d.x) < 1e-9 && Math.abs(d.y) < 1e-9) return { x: c.x, y: b.y + b.h }
  const k = 1 / Math.sqrt((d.x / (b.w / 2)) ** 2 + (d.y / (b.h / 2)) ** 2)
  return add(c, scale(d, k))
}

export function pinPoint(b: Box, pin: Pin): Point {
  return rotateAround({ x: b.x + pin.u * b.w, y: b.y + pin.v * b.h }, center(b), b.rotation ?? 0)
}

/** The pin that is nearest to a point: the point is moved to the border of the box. */
export function pinFromPoint(b: Box, p: Point): Pin {
  const q = rotateAround(borderPoint(b, p), center(b), -(b.rotation ?? 0))
  return { u: (q.x - b.x) / b.w, v: (q.y - b.y) / b.h }
}

/** The canvas point of a bend, for the two node centres. */
export function bendPoint(c0: Point, c1: Point, bend: Bend): Point {
  const chord = sub(c1, c0)
  const normal = { x: -chord.y, y: chord.x }
  return add(add(c0, scale(chord, bend.along)), scale(normal, bend.perp))
}

/** The bend that puts the curve through a canvas point. The opposite of bendPoint. */
export function bendFromPoint(c0: Point, c1: Point, p: Point): Bend {
  const chord = sub(c1, c0)
  const len2 = chord.x * chord.x + chord.y * chord.y
  if (len2 < 1e-9) return { along: 0.5, perp: 0 }
  const rel = sub(p, c0)
  return {
    along: (rel.x * chord.x + rel.y * chord.y) / len2,
    perp: (rel.x * -chord.y + rel.y * chord.x) / len2,
  }
}

export interface EdgePath {
  start: Point
  end: Point
  /** The SVG path data. */
  d: string
  /** The middle point of the curve. The bend handle is there. */
  mid: Point
  /**
   * The point where the text card starts. It is nearer to the child than the middle,
   * because the edges of one parent are farther apart there.
   */
  anchor: Point
  /** A point on the edge. 0 is the parent end, 1 is the child end. */
  pointAt: (t: number) => Point
  /** Unit vectors that point away from the edge at each end, for the arrowheads. */
  startOut: Point
  endOut: Point
}

function cubicAt(p0: Point, p1: Point, p2: Point, p3: Point, t: number): Point {
  const m = 1 - t
  return {
    x: m * m * m * p0.x + 3 * m * m * t * p1.x + 3 * m * t * t * p2.x + t * t * t * p3.x,
    y: m * m * m * p0.y + 3 * m * m * t * p1.y + 3 * m * t * t * p2.y + t * t * t * p3.y,
  }
}

function polylineAt(points: Point[], t: number): Point {
  const lengths = points.slice(1).map((p, i) => length(sub(p, points[i])))
  const total = lengths.reduce((a, b) => a + b, 0)
  let remaining = Math.min(1, Math.max(0, t)) * total
  for (let i = 0; i < lengths.length; i++) {
    if (remaining <= lengths[i] || i === lengths.length - 1) {
      return lerp(points[i], points[i + 1], lengths[i] < 1e-9 ? 0 : remaining / lengths[i])
    }
    remaining -= lengths[i]
  }
  return points[points.length - 1]
}

const f = (n: number): string => (Math.round(n * 100) / 100).toString()

function cubicPath(p0: Point, p1: Point, p2: Point, p3: Point): EdgePath {
  return {
    start: p0,
    end: p3,
    d: `M ${f(p0.x)} ${f(p0.y)} C ${f(p1.x)} ${f(p1.y)}, ${f(p2.x)} ${f(p2.y)}, ${f(p3.x)} ${f(p3.y)}`,
    mid: cubicAt(p0, p1, p2, p3, 0.5),
    anchor: cubicAt(p0, p1, p2, p3, 0.62),
    pointAt: (t) => cubicAt(p0, p1, p2, p3, t),
    startOut: unit(sub(p0, p1), unit(sub(p0, p3))),
    endOut: unit(sub(p3, p2), unit(sub(p3, p0))),
  }
}

/** The side of a box that points to a second box: the two ends of an edge with no bend use it. */
function facingSides(a: Box, b: Box): { start: Point; end: Point; axis: 'x' | 'y' } {
  const ca = center(a)
  const cb = center(b)
  const dx = cb.x - ca.x
  const dy = cb.y - ca.y
  // A goal graph goes down, thus the vertical direction has priority:
  // if one box is fully above the other box, the edge uses the top and the bottom.
  const apart = b.y >= a.y + a.h || b.y + b.h <= a.y
  if (apart || Math.abs(dy) >= Math.abs(dx)) {
    return dy >= 0
      ? { start: { x: ca.x, y: a.y + a.h }, end: { x: cb.x, y: b.y }, axis: 'y' }
      : { start: { x: ca.x, y: a.y }, end: { x: cb.x, y: b.y + b.h }, axis: 'y' }
  }
  return dx >= 0
    ? { start: { x: a.x + a.w, y: ca.y }, end: { x: b.x, y: cb.y }, axis: 'x' }
    : { start: { x: a.x, y: ca.y }, end: { x: b.x + b.w, y: cb.y }, axis: 'x' }
}

/** Half of the size of a box along a direction, with its rotation. */
function halfExtent(box: Box, direction: Point): number {
  const xAxis = rotateVec({ x: 1, y: 0 }, box.rotation ?? 0)
  const yAxis = rotateVec({ x: 0, y: 1 }, box.rotation ?? 0)
  const dot = (u: Point, v: Point) => u.x * v.x + u.y * v.y
  return (Math.abs(box.w * dot(xAxis, direction)) + Math.abs(box.h * dot(yAxis, direction))) / 2
}

/**
 * The side of a box that points to a second box, when one of the two has a rotation.
 * The side turns with its box. `normal` points out of the box.
 * The rule is the rule of `facingSides`, in the frame of the box: the top or the bottom
 * has priority, if the second box is fully above or below in that frame.
 */
function turnedSide(box: Box, other: Box): { point: Point; normal: Point } {
  const c = center(box)
  const rotation = box.rotation ?? 0
  const d = rotateVec(sub(center(other), c), -rotation)
  const apart = Math.abs(d.y) >= box.h / 2 + halfExtent(other, rotateVec({ x: 0, y: 1 }, rotation))
  const vertical = apart || Math.abs(d.y) >= Math.abs(d.x)
  const normal = vertical ? { x: 0, y: d.y >= 0 ? 1 : -1 } : { x: d.x >= 0 ? 1 : -1, y: 0 }
  const local = { x: (normal.x * box.w) / 2, y: (normal.y * box.h) / 2 }
  return { point: add(c, rotateVec(local, rotation)), normal: rotateVec(normal, rotation) }
}

/**
 * The drawn path of an edge between the parent box and the child box.
 * - No bend: the ends are on the sides that point to each other.
 * - With a bend: the curve goes through the bend point, and each end aims at that point.
 * - A pinned end stays at its pin.
 */
export function edgePath(
  edge: Pick<GoalEdge, 'kind' | 'bend' | 'parentPin' | 'childPin'>,
  parent: Box,
  child: Box,
  /** true: a curved edge grows as a branch does. It leaves at an angle and has no S shape. */
  organic = false,
): EdgePath {
  const c0 = center(parent)
  const c1 = center(child)
  const sides = facingSides(parent, child)

  if (edge.bend) {
    const m = bendPoint(c0, c1, edge.bend)
    // In the Tree mode a goal is an oval (a knot of wood, or a cluster of leaves): the branch meets the oval.
    const edgeOf = organic ? ovalPoint : borderPoint
    const start = edge.parentPin ? pinPoint(parent, edge.parentPin) : edgeOf(parent, m)
    const end = edge.childPin ? pinPoint(child, edge.childPin) : edgeOf(child, m)
    // A quadratic curve that is at `m` for t = 0.5, written as a cubic curve.
    const control = sub(scale(m, 2), scale(add(start, end), 0.5))
    return cubicPath(start, lerp(start, control, 2 / 3), lerp(end, control, 2 / 3), end)
  }

  // A box with a rotation: each end is on the side of its box that points to the other box,
  // and a curved edge leaves that side at a right angle.
  const turned = parent.rotation || child.rotation ? { a: turnedSide(parent, child), b: turnedSide(child, parent) } : null
  if (turned) sides.axis = Math.abs(turned.a.normal.y) >= Math.abs(turned.a.normal.x) ? 'y' : 'x'

  const start = edge.parentPin ? pinPoint(parent, edge.parentPin) : (turned?.a.point ?? sides.start)
  const end = edge.childPin ? pinPoint(child, edge.childPin) : (turned?.b.point ?? sides.end)

  if (turned && edge.kind === 'curved') {
    const k = Math.max(24, length(sub(end, start)) * 0.4)
    return cubicPath(start, add(start, scale(turned.a.normal, k)), add(end, scale(turned.b.normal, k)), end)
  }

  if (edge.kind === 'straight') {
    return cubicPath(start, lerp(start, end, 1 / 3), lerp(start, end, 2 / 3), end)
  }

  if (edge.kind === 'elbow') {
    const corner1 = sides.axis === 'y' ? { x: start.x, y: (start.y + end.y) / 2 } : { x: (start.x + end.x) / 2, y: start.y }
    const corner2 = sides.axis === 'y' ? { x: end.x, y: corner1.y } : { x: corner1.x, y: end.y }
    return {
      start,
      end,
      d: `M ${f(start.x)} ${f(start.y)} L ${f(corner1.x)} ${f(corner1.y)} L ${f(corner2.x)} ${f(corner2.y)} L ${f(end.x)} ${f(end.y)}`,
      mid: lerp(corner1, corner2, 0.5),
      anchor: lerp(corner1, corner2, 0.5),
      pointAt: (t) => polylineAt([start, corner1, corner2, end], t),
      startOut: unit(sub(start, corner1), unit(sub(start, end))),
      endOut: unit(sub(end, corner2), unit(sub(end, start))),
    }
  }

  if (organic) {
    // A branch leaves its parent partly along the growth direction and partly toward its
    // child, and it arrives almost in a straight line. This gives the fork of a tree.
    const grow = sides.axis === 'y' ? { x: 0, y: Math.sign(end.y - start.y || 1) } : { x: Math.sign(end.x - start.x || 1), y: 0 }
    const chord = unit(sub(end, start), grow)
    const k = length(sub(end, start)) * 0.42
    const leave = unit(add(scale(grow, 0.62), scale(chord, 0.38)), grow)
    const arrive = unit(add(scale(grow, 0.3), scale(chord, 0.7)), grow)
    return cubicPath(start, add(start, scale(leave, k)), sub(end, scale(arrive, k)), end)
  }

  // Curved: a soft S shape that leaves each node at a right angle.
  if (sides.axis === 'y') {
    const k = Math.max(24, Math.abs(end.y - start.y) / 2) * Math.sign(end.y - start.y || 1)
    return cubicPath(start, { x: start.x, y: start.y + k }, { x: end.x, y: end.y - k }, end)
  }
  const k = Math.max(24, Math.abs(end.x - start.x) / 2) * Math.sign(end.x - start.x || 1)
  return cubicPath(start, { x: start.x + k, y: start.y }, { x: end.x - k, y: end.y }, end)
}

/**
 * The outline of a branch along an edge: wide at the parent end, narrow at the child end.
 * The two ends go a short distance into the nodes, so that no gap shows at the border.
 */
export function branchShape(path: EdgePath, startWidth: number, endWidth: number, samples = 20): string {
  const left: Point[] = []
  const right: Point[] = []
  const overlap = 5
  for (let i = 0; i <= samples; i++) {
    const t = i / samples
    const p = path.pointAt(t)
    const ahead = path.pointAt(Math.min(1, t + 0.01))
    const behind = path.pointAt(Math.max(0, t - 0.01))
    const tangent = unit(sub(ahead, behind), { x: 0, y: 1 })
    const normal = { x: -tangent.y, y: tangent.x }
    // The branch gets narrow faster near the parent, as wood does at a fork.
    const half = (startWidth + (endWidth - startWidth) * t ** 0.75) / 2
    let at = p
    if (i === 0) at = sub(p, scale(tangent, overlap))
    if (i === samples) at = add(p, scale(tangent, overlap))
    left.push(add(at, scale(normal, half)))
    right.push(sub(at, scale(normal, half)))
  }
  const points = [...left, ...right.reverse()]
  return points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${f(p.x)} ${f(p.y)}`).join(' ') + ' Z'
}

/** The three corners of an arrowhead at `tip`. `out` points away from the edge. */
export function arrowhead(tip: Point, out: Point, size: number): string {
  const back = sub(tip, scale(out, size))
  const side = { x: -out.y, y: out.x }
  const a = add(back, scale(side, size * 0.5))
  const b = sub(back, scale(side, size * 0.5))
  return `M ${f(tip.x)} ${f(tip.y)} L ${f(a.x)} ${f(a.y)} L ${f(b.x)} ${f(b.y)} Z`
}

/** True if the areas that two boxes cover on the canvas overlap. A turned box covers its level bounding box. */
export function boxesOverlap(p: Box, q: Box, gap = 0): boolean {
  const a = shownBox(p)
  const b = shownBox(q)
  return a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap
}

/** The level box around a box that has a rotation: the area that the box covers on the canvas. */
export function shownBox(b: Box): Box {
  if (!b.rotation) return b
  const c = center(b)
  const halfW = halfExtent(b, { x: 1, y: 0 })
  const halfH = halfExtent(b, { x: 0, y: 1 })
  return { x: c.x - halfW, y: c.y - halfH, w: halfW * 2, h: halfH * 2 }
}

export function boundsOf(boxes: Box[]): Box | null {
  if (boxes.length === 0) return null
  const shown = boxes.map(shownBox)
  const x0 = Math.min(...shown.map((b) => b.x))
  const y0 = Math.min(...shown.map((b) => b.y))
  const x1 = Math.max(...shown.map((b) => b.x + b.w))
  const y1 = Math.max(...shown.map((b) => b.y + b.h))
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }
}
