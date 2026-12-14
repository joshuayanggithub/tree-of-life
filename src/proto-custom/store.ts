// The state of the custom canvas prototype, and the commands that change it.
// Each change to the document goes through `commit` (one undo step) or through a
// gesture (`beginGesture`, `preview`, `endGesture`: one undo step for the full drag).

import { create } from 'zustand'
import { boundsOf, boxesOverlap } from '../graph/geometry'
import { applyPositions, growTree, placeCards, routeEdges, tidy } from '../graph/layout'
import { emptyDocument, NODE_HEIGHT, NODE_WIDTH, newId } from '../graph/model'
import type { Box, GoalDocument, GoalEdge, GoalNode, Id, Look, NodeStyle, Point } from '../graph/model'
import { branchOf, childrenOf, findEdge, parentsOf, problemsOf, roots, wouldCreateCycle } from '../graph/rules'
import type { FocusMode } from '../graph/rules'
import { maslowDocument } from '../graph/maslow'
import { sampleDocument } from '../graph/sample'
import { ART_NAMES } from '../shared/style'
import type { Art } from '../shared/style'

const STORAGE_KEY = 'tree-of-life-prototype-custom'

/** The space between the text of a node and the border of its box. */
export const NODE_PAD = { x: 14, y: 12 }

export interface View {
  x: number
  y: number
  k: number
}

export type Editing = { kind: 'node'; id: Id } | { kind: 'card'; id: Id } | null

export interface Refusal {
  nodes: Id[]
  edges: Id[]
  from: Id
  to: Id
}

export interface Toast {
  text: string
  tone: 'info' | 'danger'
  undo?: boolean
}

interface State {
  doc: GoalDocument
  past: GoalDocument[]
  future: GoalDocument[]
  selection: Id[]
  view: View
  editing: Editing
  enteredGroup: Id | null
  refusal: Refusal | null
  toast: Toast | null
  gestureBase: GoalDocument | null
  gestureDirty: boolean
  /** The art of the Tree mode. A view setting of this browser: not in the tree, and not in the undo history. */
  art: Art
  /** The focus view. A view setting of this browser, as the art. */
  focus: FocusPrefs
  /** The pointer tool. Select: a drag moves goals or selects an area. Hand: a drag moves the view. */
  tool: Tool
}

export type Tool = 'select' | 'hand'

/** Changes the pointer tool. It is not saved: each visit starts with Select. */
export function setTool(tool: Tool) {
  set({ tool })
}

/** The focus view: when one item is selected, the goals that are not related to it are dimmed. */
export interface FocusPrefs {
  on: boolean
  mode: FocusMode
  /** The number of steps for each mode. 0 means all. */
  levels: Record<FocusMode, number>
}

const FOCUS_KEY = 'tree-of-life-focus'
export const FOCUS_DEFAULT: FocusPrefs = { on: true, mode: 'path', levels: { path: 2, up: 0, down: 0, near: 2 } }

function loadFocus(): FocusPrefs {
  try {
    const saved = JSON.parse(localStorage.getItem(FOCUS_KEY) ?? 'null') as Partial<FocusPrefs> | null
    if (!saved || typeof saved !== 'object') return FOCUS_DEFAULT
    const mode = (['path', 'up', 'down', 'near'] as const).includes(saved.mode as FocusMode) ? (saved.mode as FocusMode) : 'path'
    const levels = { ...FOCUS_DEFAULT.levels }
    for (const key of Object.keys(levels) as FocusMode[]) {
      const n = saved.levels?.[key]
      if (typeof n === 'number' && n >= 0 && n <= 9) levels[key] = Math.round(n)
    }
    return { on: saved.on !== false, mode, levels }
  } catch {
    return FOCUS_DEFAULT
  }
}

/** Changes the focus view, and keeps the change in this browser. */
export function setFocus(change: Partial<Omit<FocusPrefs, 'levels'>> & { levels?: Partial<Record<FocusMode, number>> }) {
  const now = get().focus
  const focus = { ...now, ...change, levels: { ...now.levels, ...change.levels } }
  set({ focus })
  try {
    localStorage.setItem(FOCUS_KEY, JSON.stringify(focus))
  } catch {
    // The setting stays for this visit only.
  }
}

const ART_KEY = 'tree-of-life-art'

function loadArt(): Art {
  try {
    const value = localStorage.getItem(ART_KEY)
    if (value && ART_NAMES.some(([art]) => art === value)) return value as Art
  } catch {
    // The default art shows.
  }
  return 'classic'
}

function load(): GoalDocument {
  try {
    const text = localStorage.getItem(STORAGE_KEY)
    if (text) {
      const doc = JSON.parse(text) as GoalDocument
      if (doc.nodes && doc.edges && problemsOf(doc).length === 0) return upgrade(doc)
    }
  } catch {
    // Saved data that cannot be read is ignored. The example graph shows.
  }
  // The first visit shows the example as "Load the example" gives it.
  const settings = sampleDocument().settings
  return exampleDocument(settings.look ?? 'plain', settings.direction === 'up' ? 'up' : 'down', settings.showReasons ?? true)
}

/**
 * The example graph in a style and a direction. It gets the layout of Tidy in that style:
 * the hand-placed example has edges that must bend around nodes. The edges go around the
 * nodes that are not their ends.
 */
/** The two examples: a small one, and a large one built on Maslow's hierarchy of needs. */
export type Example = 'small' | 'maslow'

function exampleDocument(look: Look, direction: 'down' | 'up', showReasons: boolean, example: Example = 'small'): GoalDocument {
  const sample = example === 'maslow' ? maslowDocument() : sampleDocument()
  const styled = { ...sample, settings: { ...sample.settings, look, showReasons } }
  const placed = direction === 'up' ? turned(styled, 'up') : styled
  if (look === 'tree') return placeCards(routeEdges(applyPositions(placed, growTree(placed)), true), true)
  return placeCards(routeEdges(applyPositions(placed, tidy(placed, { gapX: 60, gapY: 130 })), false), false)
}

let viewportSize = { w: 1200, h: 800 }

export const useStore = create<State>(() => ({
  doc: load(),
  past: [],
  future: [],
  selection: [],
  view: { x: 0, y: 0, k: 1 },
  editing: null,
  enteredGroup: null,
  refusal: null,
  toast: null,
  gestureBase: null,
  gestureDirty: false,
  art: loadArt(),
  focus: loadFocus(),
  tool: 'select',
}))

/** Sets the art of the Tree mode. */
export function setArt(art: Art) {
  set({ art })
  try {
    localStorage.setItem(ART_KEY, art)
  } catch {
    // The choice stays for this visit only.
  }
}

const get = useStore.getState
const set = useStore.setState

let saveTimer: number | undefined
let saveIdle: number | undefined
let saveFailed = false

/** Writes the tree to the storage of the browser now. During a layout animation, the final tree is written. */
function save() {
  if (typeof window === 'undefined') return
  window.clearTimeout(saveTimer)
  saveTimer = undefined
  if (saveIdle !== undefined && typeof cancelIdleCallback === 'function') {
    cancelIdleCallback(saveIdle)
    saveIdle = undefined
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(moving?.to ?? get().doc))
    saveFailed = false
  } catch {
    // The storage is full, or the browser does not permit its use. The message shows one time.
    if (!saveFailed) showToast({ text: 'The browser could not save this change', tone: 'danger' }, 7000)
    saveFailed = true
  }
}

function scheduleSave() {
  if (typeof window === 'undefined') return
  window.clearTimeout(saveTimer)
  if (saveIdle !== undefined && typeof cancelIdleCallback === 'function') {
    cancelIdleCallback(saveIdle)
    saveIdle = undefined
  }
  saveTimer = window.setTimeout(() => {
    saveTimer = undefined
    if (typeof requestIdleCallback === 'function') {
      saveIdle = requestIdleCallback(
        () => {
          saveIdle = undefined
          save()
        },
        { timeout: 800 },
      )
    } else {
      save()
    }
  }, 250)
}

useStore.subscribe((state, previous) => {
  if (state.doc === previous.doc || moving !== null) return
  scheduleSave()
})

// A change that is not saved yet is saved when the page closes or goes to the background.
if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => {
    if (saveTimer !== undefined || saveIdle !== undefined) save()
  })
}

// --- Motion ------------------------------------------------------------------

let reducedMotionQuery: MediaQueryList | undefined

/** True if the user asked the system for less motion. Then each change shows immediately. */
function calm(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return true
  if (!reducedMotionQuery) reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
  return reducedMotionQuery.matches
}

const easeOut = (t: number) => 1 - (1 - t) ** 3

let moving: { frame: number; to: GoalDocument } | null = null

/** Ends a layout animation now: the document gets its final positions. */
export function settle() {
  if (!moving) return
  cancelAnimationFrame(moving.frame)
  const { to } = moving
  moving = null
  set({ doc: to })
}

/**
 * Shows the nodes on their way from the old positions to the new ones. The store
 * already has the new document in its history. This only changes what shows, so that
 * you can see where each node goes.
 */
function glide(from: GoalDocument, to: GoalDocument, ms = 300) {
  if (calm()) return
  const deltas: { id: Id; ax: number; ay: number; dx: number; dy: number; b: GoalNode }[] = []
  for (const id in to.nodes) {
    const a = from.nodes[id]
    const b = to.nodes[id]
    if (a && (a.x !== b.x || a.y !== b.y)) deltas.push({ id, ax: a.x, ay: a.y, dx: b.x - a.x, dy: b.y - a.y, b })
  }
  if (deltas.length === 0) return
  const start = performance.now()
  const step = (now: number) => {
    const t = Math.min(1, (now - start) / ms)
    if (t >= 1) {
      moving = null
      set({ doc: to })
      return
    }
    const e = easeOut(t)
    const nodes = { ...to.nodes }
    for (let i = 0; i < deltas.length; i++) {
      const d = deltas[i]
      nodes[d.id] = { ...d.b, x: d.ax + d.dx * e, y: d.ay + d.dy * e }
    }
    set({ doc: { ...to, nodes } })
    moving = { frame: requestAnimationFrame(step), to }
  }
  step(start)
}

let viewFrame = 0
let viewTarget: View | null = null

/** Moves the view to a target. With `smooth`, the view goes there in a short time. */
function setView(to: View, smooth: boolean) {
  cancelAnimationFrame(viewFrame)
  viewTarget = null
  const from = get().view
  if (!smooth || calm()) return set({ view: to })
  if (from.k === to.k && from.x === to.x && from.y === to.y) return
  viewTarget = to
  const start = performance.now()
  let last = from
  const step = (now: number) => {
    // A scroll or a drag of the view during the motion takes control: the motion stops.
    if (get().view !== last) return void (viewTarget = null)
    const t = Math.min(1, (now - start) / 220)
    const e = easeOut(t)
    last = t >= 1 ? to : { k: from.k + (to.k - from.k) * e, x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e }
    set({ view: last })
    if (t < 1) viewFrame = requestAnimationFrame(step)
    else viewTarget = null
  }
  viewFrame = requestAnimationFrame(step)
}

// --- History -----------------------------------------------------------------

export function commit(change: (doc: GoalDocument) => GoalDocument) {
  flushMeasures()
  settle()
  const { doc, past } = get()
  const next = change(doc)
  if (next === doc) return
  set({ doc: next, past: [...past, doc].slice(-200), future: [], toast: staleToast() })
}

/**
 * A message with an Undo button is about the last step. After a different step, that
 * button would undo the wrong thing. Thus the message goes away.
 */
function staleToast(): Toast | null {
  const { toast } = get()
  return toast?.undo ? null : toast
}

export function beginGesture() {
  flushMeasures()
  settle()
  if (!get().gestureBase) set({ gestureBase: get().doc, gestureDirty: false })
}

/** A change during a gesture. It shows immediately, and it is not an undo step by itself. */
export function preview(change: (doc: GoalDocument) => GoalDocument) {
  const next = change(get().doc)
  if (next !== get().doc) set({ doc: next, gestureDirty: true })
}

export function endGesture() {
  const { gestureBase, gestureDirty, past } = get()
  if (!gestureBase) return
  set({
    gestureBase: null,
    gestureDirty: false,
    ...(gestureDirty ? { past: [...past, gestureBase].slice(-200), future: [], toast: staleToast() } : {}),
  })
}

function keepValid(doc: GoalDocument, ids: Id[]): Id[] {
  return ids.filter((id) => doc.nodes[id] || doc.edges[id])
}

/** The view settings are not undo steps. Thus undo and redo keep the settings that show now. */
function withView(doc: GoalDocument, now: GoalDocument): GoalDocument {
  const { look, showReasons } = now.settings
  if (doc.settings.look === look && doc.settings.showReasons === showReasons) return doc
  return { ...doc, settings: { ...doc.settings, look, showReasons } }
}

export function undo() {
  settle()
  const { past, doc, future, selection } = get()
  if (past.length === 0) return
  const previous = withView(past[past.length - 1], doc)
  set({ doc: previous, past: past.slice(0, -1), future: [doc, ...future], editing: null, selection: keepValid(previous, selection), toast: staleToast() })
  glide(doc, previous)
}

export function redo() {
  settle()
  const { past, doc, future, selection } = get()
  if (future.length === 0) return
  const next = withView(future[0], doc)
  set({ doc: next, past: [...past, doc], future: future.slice(1), editing: null, selection: keepValid(next, selection), toast: staleToast() })
  glide(doc, next)
}

// --- Selection and groups ----------------------------------------------------

type Item = GoalNode | GoalEdge

export function itemOf(doc: GoalDocument, id: Id): Item | undefined {
  return doc.nodes[id] ?? doc.edges[id]
}

function allItems(doc: GoalDocument): Item[] {
  return [...Object.values(doc.nodes), ...Object.values(doc.edges)]
}

/** Adds the other members of each group, unless you are inside that group. */
export function withGroups(doc: GoalDocument, ids: Id[], entered: Id | null): Id[] {
  let groupIds: Set<Id> | null = null
  for (let i = 0; i < ids.length; i++) {
    const groupId = itemOf(doc, ids[i])?.groupId
    if (!groupId || groupId === entered) continue
    if (!groupIds) groupIds = new Set()
    groupIds.add(groupId)
  }
  if (!groupIds) return ids
  const out = new Set(ids)
  for (const id in doc.nodes) {
    const g = doc.nodes[id].groupId
    if (g && groupIds.has(g)) out.add(id)
  }
  for (const id in doc.edges) {
    const g = doc.edges[id].groupId
    if (g && groupIds.has(g)) out.add(id)
  }
  return [...out]
}

export function select(ids: Id[]) {
  const cur = get().selection
  if (cur.length === ids.length && cur.every((id, i) => id === ids[i])) return
  set({ selection: ids })
}

export function selectBranch() {
  const { doc, selection } = get()
  const out = new Set<Id>()
  for (const id of selection) if (doc.nodes[id]) for (const b of branchOf(doc, id)) out.add(b)
  if (out.size > 0) set({ selection: [...out] })
}

export function group() {
  const { selection } = get()
  if (selection.length < 2) return
  const groupId = newId('group')
  commit((doc) => patchItems({ ...doc, groups: { ...doc.groups, [groupId]: { id: groupId } } }, selection, () => ({ groupId })))
  set({ enteredGroup: null })
}

export function ungroup() {
  const { doc, selection } = get()
  const groupIds = new Set(selection.map((id) => itemOf(doc, id)?.groupId).filter(Boolean) as Id[])
  if (groupIds.size === 0) return
  const members = allItems(doc).filter((i) => i.groupId && groupIds.has(i.groupId)).map((i) => i.id)
  commit((d) => {
    const groups = { ...d.groups }
    for (const g of groupIds) delete groups[g]
    return patchItems({ ...d, groups }, members, () => ({ groupId: undefined }))
  })
  set({ enteredGroup: null })
}

export function reorder(to: 'front' | 'back') {
  const { doc, selection } = get()
  if (selection.length === 0) return
  let maxZ = -Infinity
  let minZ = Infinity
  for (const id in doc.nodes) {
    const z = doc.nodes[id].z
    if (z > maxZ) maxZ = z
    if (z < minZ) minZ = z
  }
  for (const id in doc.edges) {
    const z = doc.edges[id].z
    if (z > maxZ) maxZ = z
    if (z < minZ) minZ = z
  }
  const ordered = [...selection].sort((a, b) => (itemOf(doc, a)?.z ?? 0) - (itemOf(doc, b)?.z ?? 0))
  const start = to === 'front' ? maxZ + 1 : minZ - ordered.length
  const zById = new Map<Id, number>()
  for (let i = 0; i < ordered.length; i++) zById.set(ordered[i], start + i)
  commit((d) => patchItems(d, ordered, (item) => ({ z: zById.get(item.id)! })))
}

// --- Document changes --------------------------------------------------------

export function patchItems(doc: GoalDocument, ids: Id[], patch: (item: Item) => Partial<GoalNode> & Partial<GoalEdge>): GoalDocument {
  let nodes = doc.nodes
  let edges = doc.edges
  for (const id of ids) {
    if (doc.nodes[id]) {
      if (nodes === doc.nodes) nodes = { ...nodes }
      nodes[id] = { ...nodes[id], ...(patch(nodes[id]) as Partial<GoalNode>) }
    } else if (doc.edges[id]) {
      if (edges === doc.edges) edges = { ...edges }
      edges[id] = { ...edges[id], ...(patch(edges[id]) as Partial<GoalEdge>) }
    }
  }
  return nodes === doc.nodes && edges === doc.edges ? doc : { ...doc, nodes, edges }
}

export function patchNode(doc: GoalDocument, id: Id, patch: Partial<GoalNode>): GoalDocument {
  return doc.nodes[id] ? { ...doc, nodes: { ...doc.nodes, [id]: { ...doc.nodes[id], ...patch } } } : doc
}

export function patchEdge(doc: GoalDocument, id: Id, patch: Partial<GoalEdge>): GoalDocument {
  return doc.edges[id] ? { ...doc, edges: { ...doc.edges, [id]: { ...doc.edges[id], ...patch } } } : doc
}

const pendingMeasures = new Map<Id, number>()
let measureScheduled = false

/** Applies all queued node height measurements in a single store update. */
export function flushMeasures() {
  measureScheduled = false
  if (pendingMeasures.size === 0) return
  const doc = get().doc
  const up = doc.settings.direction === 'up'
  let nodes = doc.nodes
  for (const [id, h] of pendingMeasures) {
    const node = nodes[id]
    if (!node || Math.abs(node.h - h) < 0.5) continue
    if (nodes === doc.nodes) nodes = { ...nodes }
    nodes[id] = { ...node, ...grownTo(node, h, up) }
  }
  pendingMeasures.clear()
  if (nodes !== doc.nodes) set({ doc: { ...doc, nodes } })
}

/** Applies a batch of measured node heights in one update. This is not an undo step. */
export function measureNodes(updates: ReadonlyArray<[Id, number]>) {
  if (updates.length === 0) return
  for (let i = 0; i < updates.length; i++) {
    const [id, h] = updates[i]
    pendingMeasures.set(id, h)
  }
  flushMeasures()
}

/** The measured height of a node. Queued and applied in one batch. This is not an undo step. */
export function measureNode(id: Id, h: number) {
  const node = get().doc.nodes[id]
  if (!node || Math.abs(node.h - h) < 0.5) return
  pendingMeasures.set(id, h)
  if (!measureScheduled) {
    measureScheduled = true
    queueMicrotask(flushMeasures)
  }
}

/**
 * A box with a new height. It grows away from its parent: the top border stays, or with the
 * roots at the bottom the bottom border stays. For a turned box these are the borders of the
 * turned box, thus a box that is turned does not jump when its text gets one more line.
 */
export function grownTo(box: Box, h: number, up: boolean): { x: number; y: number; h: number } {
  const a = ((box.rotation ?? 0) * Math.PI) / 180
  const grow = ((h - box.h) / 2) * (up ? -1 : 1)
  const cx = box.x + box.w / 2 - Math.sin(a) * grow
  const cy = box.y + box.h / 2 + Math.cos(a) * grow
  return { x: cx - box.w / 2, y: cy - h / 2, h }
}

/**
 * Changes old data into the current form. Before 2026-12-13 only the text of a node turned,
 * in a level box. Now the box turns with its text: the box gets the width of the text block
 * and the angle of the text, and its centre stays.
 */
export function upgrade(doc: GoalDocument): GoalDocument {
  if (!Object.values(doc.nodes).some((n) => n.textRotation !== undefined || n.textW !== undefined)) return doc
  const nodes: GoalDocument['nodes'] = {}
  for (const n of Object.values(doc.nodes)) {
    if (n.textRotation === undefined && n.textW === undefined) {
      nodes[n.id] = n
      continue
    }
    const { textRotation, textW, ...rest } = n
    const w = textW !== undefined ? textW + NODE_PAD.x * 2 : n.w
    // The old box was the level bounding box of the turned text. Its width gives the height of the turned box.
    const a = ((textRotation ?? 0) * Math.PI) / 180
    const sin = Math.abs(Math.sin(a))
    const h = sin > 0.2 ? Math.max(30, (n.w - w * Math.abs(Math.cos(a))) / sin) : n.h
    nodes[n.id] = { ...rest, w, h, x: n.x + n.w / 2 - w / 2, y: n.y + n.h / 2 - h / 2, rotation: textRotation ? textRotation : undefined }
  }
  return { ...doc, nodes }
}

/** Scales a node and its text to a scale (1 is the normal size). The centre of the box stays. */
export function scaleNode(doc: GoalDocument, id: Id, scale: number): GoalDocument {
  const node = doc.nodes[id]
  if (!node) return doc
  const f = scale / (node.scale ?? 1)
  const w = Math.round(node.w * f)
  const h = node.h * f
  return patchNode(doc, id, { scale: scale === 1 ? undefined : scale, w, h, x: Math.round(node.x + node.w / 2 - w / 2), y: Math.round(node.y + node.h / 2 - h / 2) })
}

/** Turns a node and its text to an angle in degrees, clockwise. The centre of the box stays. */
export function turnNode(doc: GoalDocument, id: Id, degrees: number): GoalDocument {
  const node = doc.nodes[id]
  if (!node) return doc
  let angle = ((((Math.round(degrees) + 180) % 360) + 360) % 360) - 180
  if (angle === -180) angle = 180
  const rotation = angle === 0 ? undefined : angle
  if (rotation === node.rotation) return doc
  return patchNode(doc, id, { rotation })
}

/** Turns the selected nodes by a quarter turn, clockwise. */
export function rotateSelection() {
  const { doc, selection } = get()
  const ids = selection.filter((id) => doc.nodes[id])
  if (ids.length === 0) return
  commit((d) => ids.reduce((next, id) => turnNode(next, id, (next.nodes[id].rotation ?? 0) + 90), d))
}

function topZ(doc: GoalDocument): number {
  let max = 0
  for (const id in doc.nodes) if (doc.nodes[id].z > max) max = doc.nodes[id].z
  for (const id in doc.edges) if (doc.edges[id].z > max) max = doc.edges[id].z
  return max + 1
}

function bottomZ(doc: GoalDocument): number {
  let min = 0
  for (const id in doc.nodes) if (doc.nodes[id].z < min) min = doc.nodes[id].z
  for (const id in doc.edges) if (doc.edges[id].z < min) min = doc.edges[id].z
  return min - 1
}

/** Moves a new box to the side until it is clear of the other nodes. `step` < 0 moves it to the left. */
function freeSpot(doc: GoalDocument, spot: Box, step = NODE_WIDTH + 40): Box {
  const boxes = Object.values(doc.nodes)
  const out = { ...spot }
  for (let i = 0; i < 200 && boxes.some((b) => boxesOverlap(b, out, 16)); i++) out.x += step
  return out
}

function newNode(doc: GoalDocument, spot: Box): GoalNode {
  return { id: newId('node'), title: '', notes: '', style: {}, z: topZ(doc), ...spot }
}

function newEdge(doc: GoalDocument, parent: Id, child: Id): GoalEdge {
  return { id: newId('edge'), parent, child, kind: 'curved', bend: null, card: null, style: {}, z: bottomZ(doc) }
}

/** Adds a child below the parent. With `at`, the child goes to that position. */
export function addChild(parentId: Id, at?: Point): Id | null {
  // The new node gets its position from the final layout, not from a frame of an animation.
  settle()
  const { doc } = get()
  const parent = doc.nodes[parentId]
  if (!parent) return null
  let spot: Box
  if (at) {
    spot = { x: at.x - NODE_WIDTH / 2, y: at.y - 20, w: NODE_WIDTH, h: NODE_HEIGHT }
  } else {
    // The child goes away from the roots: below the parent, or above it if the graph grows up.
    const up = doc.settings.direction === 'up'
    const children = childrenOf(doc, parentId).map((id) => doc.nodes[id])
    const y = up ? parent.y - 110 - NODE_HEIGHT : parent.y + parent.h + 110
    spot = { x: parent.x + (parent.w - NODE_WIDTH) / 2, y, w: NODE_WIDTH, h: NODE_HEIGHT }
    let step = NODE_WIDTH + 40
    if (children.length > 0) {
      // The children stay balanced under the parent: a new child goes on the side that has fewer.
      const left = Math.min(...children.map((c) => c.x))
      const right = Math.max(...children.map((c) => c.x + c.w))
      const middle = parent.x + parent.w / 2
      const moreAtLeft = middle - left > right - middle
      spot.x = moreAtLeft ? right + 40 : left - 40 - NODE_WIDTH
      if (!moreAtLeft) step = -step
      spot.y = up ? Math.min(...children.map((c) => c.y + c.h)) - NODE_HEIGHT : Math.max(...children.map((c) => c.y))
    }
    spot = freeSpot(doc, spot, step)
  }
  const node = newNode(doc, spot)
  commit((d) => {
    const withNode = { ...d, nodes: { ...d.nodes, [node.id]: node } }
    const edge = newEdge(withNode, parentId, node.id)
    return { ...withNode, edges: { ...withNode.edges, [edge.id]: edge } }
  })
  set({ selection: [node.id], editing: { kind: 'node', id: node.id }, enteredGroup: null })
  return node.id
}

/**
 * Adds a root goal: a goal with no parent. With `at`, its centre goes to that position.
 * Without `at`, it goes to the middle of the window.
 */
export function addRoot(at?: Point): Id {
  settle()
  const { doc, view } = get()
  const c = at ?? { x: (viewportSize.w / 2 - view.x) / view.k, y: (viewportSize.h / 2 - view.y) / view.k }
  const spot = { x: Math.round(c.x - NODE_WIDTH / 2), y: Math.round(c.y - NODE_HEIGHT / 2), w: NODE_WIDTH, h: NODE_HEIGHT }
  const created = newNode(doc, at ? spot : freeSpot(doc, spot))
  commit((d) => ({ ...d, nodes: { ...d.nodes, [created.id]: created } }))
  set({ selection: [created.id], editing: { kind: 'node', id: created.id }, enteredGroup: null })
  return created.id
}

/**
 * Escape in a node that is new and has no text: the node goes away, as if you did not
 * add it. The selection goes back to its parent. Returns true if the node was removed.
 */
export function cancelNewNode(id: Id): boolean {
  const { past, doc } = get()
  const node = doc.nodes[id]
  const before = past[past.length - 1]
  // Only a node that the last step made, and that is still empty.
  if (!node || node.title.trim() !== '' || node.notes.trim() !== '' || !before || before.nodes[id]) return false
  const parent = parentsOf(doc, id)[0]
  set({ doc: withView(before, doc), past: past.slice(0, -1), future: [], editing: null, selection: parent ? [parent] : [] })
  return true
}

/** Adds a sibling below the first parent. A root gets a new root adjacent to it. */
export function addSibling(id: Id): Id | null {
  settle()
  const { doc } = get()
  const node = doc.nodes[id]
  if (!node) return null
  const parents = parentsOf(doc, id)
  if (parents.length > 0) return addChild(parents[0])
  const spot = freeSpot(doc, { x: node.x + node.w + 60, y: node.y, w: NODE_WIDTH, h: NODE_HEIGHT })
  const created = newNode(doc, spot)
  commit((d) => ({ ...d, nodes: { ...d.nodes, [created.id]: created } }))
  set({ selection: [created.id], editing: { kind: 'node', id: created.id } })
  return created.id
}

let refusalTimer: number | undefined
let toastTimer: number | undefined

export function showToast(toast: Toast, ms = 3200) {
  set({ toast })
  window.clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => set({ toast: null }), ms)
}

/** Tells you why a connection is not permitted, or null if it is permitted. */
export function connectionProblem(doc: GoalDocument, parent: Id, child: Id): { reason: 'loop' | 'exists'; nodes: Id[]; edges: Id[] } | null {
  if (findEdge(doc, parent, child)) return { reason: 'exists', nodes: [], edges: [] }
  const loop = wouldCreateCycle(doc, parent, child)
  return loop ? { reason: 'loop', ...loop } : null
}

/** Connects parent → child. A connection that makes a loop is refused, and the path shows. */
export function connect(parent: Id, child: Id): boolean {
  const { doc } = get()
  const problem = connectionProblem(doc, parent, child)
  if (problem?.reason === 'exists') {
    showToast({ text: 'These two items are connected already', tone: 'info' })
    return false
  }
  if (problem) {
    set({ refusal: { nodes: problem.nodes, edges: problem.edges, from: parent, to: child } })
    window.clearTimeout(refusalTimer)
    refusalTimer = window.setTimeout(() => set({ refusal: null }), 3200)
    showToast({ text: 'This connection makes a loop', tone: 'danger' })
    return false
  }
  const edge = newEdge(doc, parent, child)
  commit((d) => ({ ...d, edges: { ...d.edges, [edge.id]: edge } }))
  set({ selection: [edge.id] })
  return true
}

/** Deletes the selection. With `branch`, also each item below that has no parent outside the branch. */
export function removeSelection(branch: boolean) {
  const { doc, selection } = get()
  if (selection.length === 0) return
  const nodeIds = new Set(selection.filter((id) => doc.nodes[id]))
  const edgeIds = new Set(selection.filter((id) => doc.edges[id]))
  if (branch) {
    const candidates = new Set<Id>()
    for (const id of [...nodeIds]) for (const b of branchOf(doc, id)) candidates.add(b)
    // An item stays if one of its parents is outside the set that is deleted.
    let changed = true
    while (changed) {
      changed = false
      for (const id of candidates) {
        if (nodeIds.has(id)) continue
        if (parentsOf(doc, id).every((p) => nodeIds.has(p))) {
          nodeIds.add(id)
          changed = true
        }
      }
    }
  }
  const rootsBefore = new Set(roots(doc))
  commit((d) => {
    const nodes = { ...d.nodes }
    const edges = { ...d.edges }
    for (const id of nodeIds) delete nodes[id]
    for (const e of Object.values(d.edges)) {
      if (edgeIds.has(e.id) || nodeIds.has(e.parent) || nodeIds.has(e.child)) delete edges[e.id]
    }
    return { ...d, nodes, edges }
  })
  const newRoots = roots(get().doc).filter((id) => !rootsBefore.has(id))
  set({ selection: [], editing: null })
  // A deletion of many items, or one that changes what a root is, gets a message with Undo.
  const notes: string[] = []
  if (nodeIds.size > 1) notes.push(`${nodeIds.size} nodes deleted`)
  if (newRoots.length > 0) notes.push(newRoots.length === 1 ? '1 item became a root' : `${newRoots.length} items became roots`)
  if (notes.length > 0) showToast({ text: notes.join('. '), tone: 'info', undo: true }, 5000)
}

export function setNodeStyle(style: NodeStyle | null) {
  const { doc, selection } = get()
  const ids = selection.filter((id) => doc.nodes[id])
  commit((d) => patchItems(d, ids, (item) => ({ style: style ? { ...(item as GoalNode).style, ...style } : {} })))
}

export function setEdges(patch: (edge: GoalEdge) => Partial<GoalEdge>) {
  const { doc, selection } = get()
  const ids = selection.filter((id) => doc.edges[id])
  commit((d) => patchItems(d, ids, (item) => patch(item as GoalEdge)))
}

/** The drawing style. This is a setting of the document, not an undo step. */
export function setLook(look: Look) {
  // A layout animation ends first. Else its next frame brings back the old setting.
  settle()
  const { doc } = get()
  set({ doc: { ...doc, settings: { ...doc.settings, look } } })
}

/** Shows or hides the text of the edges (the reasons). This is not an undo step. */
export function setShowReasons(showReasons: boolean) {
  settle()
  const { doc } = get()
  set({ doc: { ...doc, settings: { ...doc.settings, showReasons } } })
}

/**
 * Turns the graph: roots at the top, or roots at the bottom. Each node keeps its position
 * relative to the others, as in a mirror. Bends, pins, and text cards turn with the graph.
 */
export function setDirection(direction: 'down' | 'up') {
  if (get().doc.settings.direction === direction) return
  const before = get().doc
  commit((d) => turned(d, direction))
  fitView(true)
  glide(before, get().doc)
}

/** The document as in a mirror, top to bottom, with the given direction. */
function turned(d: GoalDocument, direction: 'down' | 'up'): GoalDocument {
  const nodes: GoalDocument['nodes'] = {}
  for (const n of Object.values(d.nodes)) nodes[n.id] = { ...n, y: -(n.y + n.h), rotation: n.rotation ? -n.rotation : undefined }
  const edges: GoalDocument['edges'] = {}
  for (const e of Object.values(d.edges)) {
    edges[e.id] = {
      ...e,
      bend: e.bend ? { ...e.bend, perp: -e.bend.perp } : null,
      card: e.card ? { ...e.card, dy: -e.card.dy } : null,
      parentPin: e.parentPin ? { u: e.parentPin.u, v: 1 - e.parentPin.v } : undefined,
      childPin: e.childPin ? { u: e.childPin.u, v: 1 - e.childPin.v } : undefined,
    }
  }
  return { ...d, nodes, edges, settings: { ...d.settings, direction } }
}

/** Marks the selected nodes as done, or not done if all of them are done. */
export function toggleDone() {
  const { doc, selection } = get()
  const ids = selection.filter((id) => doc.nodes[id])
  if (ids.length === 0) return
  const done = !ids.every((id) => doc.nodes[id].done)
  commit((d) => patchItems(d, ids, () => ({ done })))
}

/** Makes an edge the main branch of its child. The other edges of that child become vines. */
export function makeMainBranch(edgeId: Id) {
  const edge = get().doc.edges[edgeId]
  if (!edge) return
  commit((d) => {
    const siblings = Object.values(d.edges).filter((e) => e.child === edge.child).map((e) => e.id)
    return patchItems(d, siblings, (e) => ({ main: e.id === edgeId }))
  })
}

export function tidyNow() {
  const { doc, selection } = get()
  const ids = selection.filter((id) => doc.nodes[id])
  // In Tree mode, Tidy on the full graph gives the graph the shape of a tree.
  const asTree = doc.settings.look === 'tree' && ids.length < 2
  commit((d) => {
    if (asTree) return placeCards(routeEdges(applyPositions(d, growTree(d)), true), true)
    const placed = applyPositions(d, tidy(d, { ids: ids.length >= 2 ? ids : undefined, gapX: 60, gapY: 130 }))
    // A layout of the full graph also takes each edge around the nodes that are not its ends,
    // and puts each reason on a free part of its edge.
    const organic = d.settings.look === 'tree'
    return ids.length >= 2 ? placed : placeCards(routeEdges(placed, organic), organic)
  })
  const after = get().doc
  if (after === doc) return
  if (ids.length < 2) fitView(true)
  glide(doc, after)
}

export function resetExample(example: Example = 'small') {
  // The example comes back in the style and the direction that you use now.
  const { look, direction, showReasons } = get().doc.settings
  commit(() => exampleDocument(look ?? 'plain', direction === 'up' ? 'up' : 'down', showReasons ?? true, example))
  set({ selection: [], editing: null, enteredGroup: null, refusal: null })
  fitView(true)
  // The layout used estimated heights. The page measures the text of each goal in the next
  // frames (an oval in the Tree mode needs more lines). Then the layout runs again with the true
  // heights, in the same undo step. A change by you in these frames stops it.
  const past = get().past.length
  const ids = Object.keys(get().doc.nodes).join()
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      const { doc, past: now } = get()
      if (now.length !== past || Object.keys(doc.nodes).join() !== ids) return
      const tree = doc.settings.look === 'tree'
      const placed = tree ? applyPositions(doc, growTree(doc)) : applyPositions(doc, tidy(doc, { gapX: 60, gapY: 130 }))
      set({ doc: placeCards(routeEdges(placed, tree), tree) })
      fitView(true)
    }),
  )
  showToast({ text: example === 'maslow' ? 'The Maslow example is loaded' : 'The example is loaded', tone: 'info', undo: true }, 5000)
}

/** Removes all goals, so that you can start your own tree. The view settings stay. One undo step. */
export function newTree() {
  const had = Object.keys(get().doc.nodes).length > 0
  commit((d) => ({ ...emptyDocument(), settings: d.settings }))
  set({ selection: [], editing: null, enteredGroup: null, refusal: null })
  fitView(true)
  if (had) showToast({ text: 'The tree is empty now', tone: 'info', undo: true }, 5000)
}

// --- Editing -----------------------------------------------------------------

export function startEditing(editing: Editing) {
  if (editing?.kind === 'card') {
    const edge = get().doc.edges[editing.id]
    if (!edge) return
    // You cannot write a reason that does not show.
    if (get().doc.settings.showReasons === false) setShowReasons(true)
    beginGesture()
    if (!edge.card) preview((d) => patchEdge(d, edge.id, { card: { text: '', dx: 0, dy: 0, w: 170 } }))
  } else {
    beginGesture()
  }
  set({ editing })
}

export function stopEditing() {
  const { editing, doc } = get()
  if (!editing) return
  if (editing.kind === 'card') {
    const edge = doc.edges[editing.id]
    // A card with no text is removed.
    if (edge?.card && edge.card.text.trim() === '') {
      const hadCard = get().gestureBase?.edges[edge.id]?.card
      if (hadCard) preview((d) => patchEdge(d, edge.id, { card: null }))
      else set({ doc: patchEdge(doc, edge.id, { card: null }), gestureDirty: false })
    }
  }
  set({ editing: null })
  endGesture()
}

// --- View --------------------------------------------------------------------

export function setViewportSize(w: number, h: number) {
  viewportSize = { w, h }
}

export function fitView(smooth = false, only?: Iterable<Id>) {
  // During a layout animation, the view fits the final positions.
  const doc = moving?.to ?? get().doc
  const part = only ? [...only].map((id) => doc.nodes[id]).filter(Boolean) : null
  let bounds = boundsOf(part ?? Object.values(doc.nodes))
  if (!bounds) return setView({ x: viewportSize.w / 2, y: viewportSize.h / 3, k: 1 }, smooth)
  if (part) {
    // Some of the goals (the focus view): room for their leaves, and no room for a trunk.
    const crown = doc.settings.look === 'tree' ? 60 : 30
    bounds = { x: bounds.x - crown, y: bounds.y - crown, w: bounds.w + crown * 2, h: bounds.h + crown * 2 }
  } else if (doc.settings.look === 'tree') {
    // Room for the trunk on the side of the roots, and for the leaves around the crown.
    const trunk = 190
    const crown = 70
    const down = doc.settings.direction === 'down'
    bounds = { x: bounds.x - crown, y: bounds.y - (down ? trunk : crown), w: bounds.w + crown * 2, h: bounds.h + crown + trunk }
  }
  // The selection toolbar is at the top of the canvas, and the zoom controls are at the bottom.
  const tree = doc.settings.look === 'tree'
  const pad = tree ? { x: 30, top: 58, bottom: 46 } : { x: 90, top: 90, bottom: 90 }
  const room = { w: viewportSize.w - pad.x * 2, h: viewportSize.h - pad.top - pad.bottom }
  const scale = Math.max(0.15, Math.min(1, room.w / bounds.w, room.h / bounds.h))
  const view = {
    k: scale,
    x: viewportSize.w / 2 - (bounds.x + bounds.w / 2) * scale,
    y: pad.top + room.h / 2 - (bounds.y + bounds.h / 2) * scale,
  }
  setView(view, smooth)
}

/** Zooms to 100% about a point of the window. During a view motion, it starts from the target of that motion. */
export function zoomToActual(screen: Point) {
  const view = viewTarget ?? get().view
  zoomAt(screen, 1 / view.k, true)
}

export function zoomAt(screen: Point, factor: number, smooth = false) {
  // A second click during the motion continues from the target of the first click.
  const view = (smooth && viewTarget) || get().view
  const k = Math.min(4, Math.max(0.1, view.k * factor))
  const ratio = k / view.k
  setView({ k, x: screen.x - (screen.x - view.x) * ratio, y: screen.y - (screen.y - view.y) * ratio }, smooth)
}

export function panBy(dx: number, dy: number) {
  const { view } = get()
  set({ view: { ...view, x: view.x + dx, y: view.y + dy } })
}

/** Moves the view so that a node is in the window. */
/**
 * Moves the selection to a near node, with the keyboard.
 * 'root' and 'leaf' go one level toward the roots or toward the actions. 'prev' and 'next'
 * go to the node at the left or right on the same level. With no selection, the first root is selected.
 */
export function selectNear(way: 'root' | 'leaf' | 'prev' | 'next') {
  const { doc, selection } = get()
  const nodes = Object.values(doc.nodes)
  if (nodes.length === 0) return
  const current = selection.find((id) => doc.nodes[id])
  const byX = (ids: Id[]) => ids.map((id) => doc.nodes[id]).sort((a, b) => a.x + a.w / 2 - (b.x + b.w / 2))
  let next: GoalNode | undefined
  if (!current) {
    next = byX(roots(doc))[0] ?? nodes[0]
  } else if (way === 'root' || way === 'leaf') {
    const near = way === 'root' ? parentsOf(doc, current) : childrenOf(doc, current)
    // The near node that is the most nearly in line with the current node.
    const c = doc.nodes[current]
    next = byX(near).sort((a, b) => Math.abs(a.x + a.w / 2 - c.x - c.w / 2) - Math.abs(b.x + b.w / 2 - c.x - c.w / 2))[0]
  } else {
    // Nodes on about the same level: the siblings, or else the other roots.
    const parents = parentsOf(doc, current)
    const level = parents.length > 0 ? [...new Set(parents.flatMap((p) => childrenOf(doc, p)))] : roots(doc)
    const row = byX(level)
    const i = row.findIndex((n) => n.id === current)
    next = row[i + (way === 'next' ? 1 : -1)]
  }
  if (!next) return
  set({ selection: [next.id], enteredGroup: null })
  reveal(next.id)
}

export function reveal(id: Id) {
  const { doc, view } = get()
  const n = doc.nodes[id]
  if (!n) return
  const left = n.x * view.k + view.x
  const top = n.y * view.k + view.y
  const right = left + n.w * view.k
  const bottom = top + n.h * view.k
  const margin = 80
  let dx = 0
  let dy = 0
  if (left < margin) dx = margin - left
  else if (right > viewportSize.w - margin) dx = viewportSize.w - margin - right
  if (top < margin) dy = margin - top
  else if (bottom > viewportSize.h - margin) dy = viewportSize.h - margin - bottom
  if (dx !== 0 || dy !== 0) setView({ ...view, x: view.x + dx, y: view.y + dy }, true)
}
