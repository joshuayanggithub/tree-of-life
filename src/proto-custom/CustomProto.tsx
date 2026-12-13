// Prototype B: an editor that is built for this tool with React and SVG.

import { memo, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, PointerEvent as ReactPointerEvent, MouseEvent as ReactMouseEvent, ReactNode } from 'react'
import { arrowhead, bendFromPoint, boundsOf, boxesOverlap, branchShape, center, edgePath } from '../graph/geometry'
import type { EdgePath } from '../graph/geometry'
import type { ArrowheadSetting, Box, EdgeKind, GoalDocument, GoalEdge, GoalNode, Id, Look, Point } from '../graph/model'
import { focusOf, leafLoads, levelsOf, mainEdges, rolesOf } from '../graph/rules'
import type { FocusMode, Role } from '../graph/rules'
import { ACCENT, ART, ART_NAMES, ART_ORDER, artStage, branchTones, DANGER, EDGE_COLOR, PRESET_COLORS, resolveNodeStyle } from '../shared/style'
import type { Art } from '../shared/style'
import { artRoles, clumpFill, knotFill } from '../shared/arts'
// The type faces of the Tree art options. They are part of the app: no request leaves the computer.
import '@fontsource/old-standard-tt/400.css'
import '@fontsource/old-standard-tt/400-italic.css'
import '@fontsource/old-standard-tt/700.css'
import '@fontsource/courier-prime/400.css'
import '@fontsource/courier-prime/400-italic.css'
import '@fontsource/courier-prime/700.css'
import '@fontsource/courier-prime/700-italic.css'
import '@fontsource/marcellus/400.css'
import '@fontsource/marcellus-sc/400.css'
import '@fontsource/jost/400.css'
import '@fontsource/jost/500.css'
import './custom-proto.css'
import {
  addChild,
  addRoot,
  addSibling,
  beginGesture,
  cancelNewNode,
  commit,
  connect,
  connectionProblem,
  endGesture,
  fitView,
  group,
  makeMainBranch,
  measureNode,
  newTree,
  panBy,
  patchEdge,
  patchItems,
  patchNode,
  preview,
  redo,
  removeSelection,
  reorder,
  resetExample,
  rotateSelection,
  reveal,
  select,
  selectBranch,
  selectNear,
  setArt,
  setFocus,
  setTool,
  showToast,
  zoomToActual,
  setDirection,
  setEdges,
  setLook,
  setNodeStyle,
  setShowReasons,
  setViewportSize,
  startEditing,
  stopEditing,
  tidyNow,
  toggleDone,
  grownTo,
  scaleNode,
  turnNode,
  undo,
  ungroup,
  useStore,
  withGroups,
  zoomAt,
} from './store'
import type { View } from './store'

type Gesture =
  | { type: 'none' }
  | { type: 'pan'; start: Point; view: View; tap?: Id | null }
  | { type: 'move'; start: Point; base: Record<Id, Point>; moved: boolean; toggle?: Id }
  | { type: 'marquee'; start: Point; keep: Id[] }
  | { type: 'bend'; edge: Id; grab: Point }
  | { type: 'card'; edge: Id; grab: Point }
  | { type: 'connect'; from: Id; start: Point; moved: boolean }
  | { type: 'width'; node: Id; side: 'l' | 'r'; base: Box; start: Point }
  | { type: 'scale'; node: Id; base: GoalNode; anchor: Point; corner: Point }
  | { type: 'rotate'; node: Id; center: Point; grab: number; base: number }

/** The menu that a right-click opens: where it is, and what the pointer was on. */
interface MenuAt {
  x: number
  y: number
  world: Point
  kind: 'node' | 'edge' | 'canvas'
  /** True when a mouse opened the menu. Then no row gets the focus until an arrow key. */
  byPointer: boolean
}

interface LinkPreview {
  from: Id
  to: Point
  target: Id | null
  bad: boolean
}

const getState = useStore.getState

function pathOf(edge: GoalEdge, nodes: Record<Id, GoalNode>): EdgePath | null {
  const parent = nodes[edge.parent]
  const child = nodes[edge.child]
  // In Tree mode an edge grows as a branch does.
  return parent && child ? edgePath(edge, parent, child, getState().doc.settings.look === 'tree') : null
}

// ---------------------------------------------------------------------------
// Canvas
// ---------------------------------------------------------------------------

function Canvas() {
  const ref = useRef<HTMLDivElement>(null)
  const doc = useStore((s) => s.doc)
  const view = useStore((s) => s.view)
  const selection = useStore((s) => s.selection)
  const editing = useStore((s) => s.editing)
  const refusal = useStore((s) => s.refusal)
  const enteredGroup = useStore((s) => s.enteredGroup)
  const art = useStore((s) => s.art)
  const stage = useMemo(() => artStage(art), [art])

  const gesture = useRef<Gesture>({ type: 'none' })
  const linkRef = useRef<LinkPreview | null>(null)
  const spaceDown = useRef(false)
  // The time of the last right-click press, to tell a mouse menu from a keyboard menu.
  const menuPress = useRef(-Infinity)
  const [marquee, setMarquee] = useState<Box | null>(null)
  const [link, setLinkState] = useState<LinkPreview | null>(null)
  const [mode, setMode] = useState('idle')
  const [menu, setMenu] = useState<MenuAt | null>(null)

  const setLink = (value: LinkPreview | null) => {
    linkRef.current = value
    setLinkState(value)
  }

  const selected = useMemo(() => new Set(selection), [selection])
  const look: Look = doc.settings.look ?? 'plain'
  const up = doc.settings.direction === 'up'
  const reasons = doc.settings.showReasons !== false
  const roles = useMemo(() => rolesOf(doc), [doc.nodes, doc.edges])
  const levels = useMemo(() => levelsOf(doc), [doc.nodes, doc.edges])
  // The Tree style: which edges are wood, and how many leaves each node carries.
  const tree = useMemo(() => {
    const main = mainEdges(doc)
    return { main, loads: leafLoads(doc, main) }
  }, [doc.nodes, doc.edges])
  const nodes = useMemo(() => Object.values(doc.nodes), [doc.nodes])
  const edges = useMemo(() => Object.values(doc.edges), [doc.edges])
  const rank = useMemo(() => {
    const out: Record<Id, number> = {}
    ;[...nodes, ...edges].sort((a, b) => a.z - b.z).forEach((item, i) => (out[item.id] = i + 1))
    return out
  }, [nodes, edges])
  const paths = useMemo(() => {
    const out: Record<Id, EdgePath> = {}
    for (const e of edges) {
      const p = pathOf(e, doc.nodes)
      if (p) out[e.id] = p
    }
    return out
  }, [edges, doc.nodes, look])

  // The wood of the Tree mode, as lines of points. The single leaves of some art options grow on it.
  const twigs = useMemo(() => {
    if (look !== 'tree') return []
    return edges
      .filter((e) => paths[e.id] && tree.main.has(e.id))
      .map((e) => ({ id: e.id, toLeaf: roles[e.child] === 'leaf', points: Array.from({ length: 13 }, (_, i) => paths[e.id].pointAt(i / 12)) }))
  }, [edges, paths, look, tree.main, roles])

  // The size of the window, and the first view.
  useLayoutEffect(() => {
    const el = ref.current as HTMLDivElement
    setViewportSize(el.clientWidth, el.clientHeight)
    fitView()
    const observer = new ResizeObserver(() => setViewportSize(el.clientWidth, el.clientHeight))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // Two-finger scroll moves the view. Pinch or Cmd+scroll changes the zoom.
  useEffect(() => {
    const el = ref.current as HTMLDivElement
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const rect = el.getBoundingClientRect()
      if (e.ctrlKey || e.metaKey) zoomAt({ x: e.clientX - rect.left, y: e.clientY - rect.top }, Math.exp(-e.deltaY * 0.01))
      else panBy(-e.deltaX, -e.deltaY)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // Shortcuts stop only while you type text. A colour control keeps the focus
      // after you use it, and the shortcuts must continue to operate then.
      const target = e.target as HTMLElement
      if (isTextEntry(target)) return
      // An open menu gets all its keys. A control that got the focus from the keyboard
      // gets Enter and Space: these must operate the control, not the canvas.
      if (target.closest('[role="menu"]')) return
      if ((e.key === 'Enter' || e.key === ' ') && target.matches('button:focus-visible, a:focus-visible, summary:focus-visible')) return
      const s = getState()
      const mod = e.metaKey || e.ctrlKey
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key
      const single = s.selection.length === 1 ? s.selection[0] : null
      const singleNode = single && s.doc.nodes[single] ? single : null
      const done = () => e.preventDefault()

      if (key === ' ') {
        // The pointer shows that a drag now moves the view.
        spaceDown.current = true
        el().classList.add('cp-space')
        return done()
      }
      if (mod && key === 'z') return done(), e.shiftKey ? redo() : undo()
      if (mod && key === 'g') return done(), e.shiftKey ? ungroup() : group()
      if (mod && e.shiftKey && key === 'b') return done(), selectBranch()
      if (mod && key === 'a') return done(), select([...Object.keys(s.doc.nodes), ...Object.keys(s.doc.edges)])
      if (mod && key === '0') return done(), fitView(true)
      if (mod && key === '1') return done(), zoomToActual({ x: el().clientWidth / 2, y: el().clientHeight / 2 })
      if (e.altKey && !mod && key.startsWith('Arrow')) {
        // Option (Alt) and an arrow key move the selection to a near node.
        // Up and Down go toward the roots or toward the actions, as the graph grows.
        const towardRoot = s.doc.settings.direction === 'up' ? 'ArrowDown' : 'ArrowUp'
        const towardLeaf = towardRoot === 'ArrowUp' ? 'ArrowDown' : 'ArrowUp'
        done()
        if (key === towardRoot) return selectNear('root')
        if (key === towardLeaf) return selectNear('leaf')
        return selectNear(key === 'ArrowLeft' ? 'prev' : 'next')
      }
      if (mod && key === ']') return done(), reorder('front')
      if (mod && key === '[') return done(), reorder('back')
      if (mod) return

      switch (key) {
        case 'Delete':
        case 'Backspace':
          return done(), removeSelection(e.shiftKey)
        case ']':
          return reorder('front')
        case '[':
          return reorder('back')
        case 'Tab': {
          // With no single node selected, Tab moves the focus between the controls, as usual.
          if (!singleNode || e.shiftKey) return
          done()
          const id = addChild(singleNode)
          if (id) reveal(id)
          return
        }
        case 'Enter': {
          const id = singleNode ? addSibling(singleNode) : null
          if (id) done(), reveal(id)
          return
        }
        case 'd': {
          // Marks the selected actions as done, or not done.
          const ids = s.selection.filter((id) => s.doc.nodes[id])
          const roles = rolesOf(s.doc)
          if (ids.length > 0 && ids.every((id) => roles[id] === 'leaf')) toggleDone()
          return
        }
        case 'v':
          return setTool('select')
        case 'h':
          return setTool('hand')
        case 'f': {
          // Turns the focus view on or off.
          const on = !s.focus.on
          setFocus({ on })
          showToast({ text: on ? 'Focus is on: select a goal to see its path' : 'Focus is off', tone: 'info' }, 2200)
          return
        }
        case 'F2':
          if (single) done(), startEditing({ kind: s.doc.nodes[single] ? 'node' : 'card', id: single })
          return
        case 'Escape':
          if (s.enteredGroup) useStore.setState({ enteredGroup: null })
          return select([])
        case 'ArrowLeft':
        case 'ArrowRight':
        case 'ArrowUp':
        case 'ArrowDown': {
          const step = e.shiftKey ? 10 : 1
          const dx = key === 'ArrowLeft' ? -step : key === 'ArrowRight' ? step : 0
          const dy = key === 'ArrowUp' ? -step : key === 'ArrowDown' ? step : 0
          const ids = s.selection.filter((id) => s.doc.nodes[id])
          if (ids.length === 0) return
          done()
          return commit((d) => patchItems(d, ids, (n) => ({ x: (n as GoalNode).x + dx, y: (n as GoalNode).y + dy })))
        }
      }
    }
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key !== ' ') return
      spaceDown.current = false
      el().classList.remove('cp-space')
    }
    const el = () => ref.current as HTMLDivElement
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
    }
  }, [])

  const pointOf = (e: { clientX: number; clientY: number }) => {
    const rect = (ref.current as HTMLDivElement).getBoundingClientRect()
    const v = getState().view
    const screen = { x: e.clientX - rect.left, y: e.clientY - rect.top }
    return { screen, world: { x: (screen.x - v.x) / v.k, y: (screen.y - v.y) / v.k } }
  }

  const hitOf = (el: Element | null) => {
    const hit = el?.closest<HTMLElement>('[data-kind]')
    return { kind: hit?.dataset.kind, id: hit?.dataset.id ?? '', side: hit?.dataset.side }
  }

  const onPointerDown = (e: ReactPointerEvent) => {
    // A right-click, or Control-click on a Mac, opens the menu. It does not select or drag.
    if (e.button === 2 || (MOD === 'Cmd' && e.ctrlKey && e.pointerType === 'mouse')) {
      menuPress.current = e.timeStamp
      return
    }
    const target = e.target as HTMLElement
    if (target.closest('textarea')) return
    const { kind, id, side } = hitOf(target)
    const p = pointOf(e)
    // Work on the canvas takes the keyboard away from a control in a bar.
    const focused = document.activeElement
    if (focused instanceof HTMLButtonElement && !target.closest('button')) focused.blur()
    if (getState().editing) stopEditing()
    const s = getState()
    const el = ref.current as HTMLDivElement
    el.setPointerCapture(e.pointerId)

    if (e.button === 1 || spaceDown.current) {
      gesture.current = { type: 'pan', start: p.screen, view: s.view }
      return setMode('pan')
    }
    if (s.tool === 'hand') {
      // The Hand tool: a drag moves the view, also on a goal. A click with no drag selects
      // the item under the pointer, so that the focus view follows it. Nothing else changes.
      const item = kind === 'card' || kind === 'bend' || kind === 'edge' ? (s.doc.edges[id] ? id : null) : kind && s.doc.nodes[id] ? id : null
      gesture.current = { type: 'pan', start: p.screen, view: s.view, tap: item }
      return setMode('pan')
    }

    const pick = (itemId: Id) => {
      const groupId = (s.doc.nodes[itemId] ?? s.doc.edges[itemId])?.groupId
      const entered = groupId && groupId === s.enteredGroup ? s.enteredGroup : null
      if (!entered && s.enteredGroup) useStore.setState({ enteredGroup: null })
      const ids = withGroups(s.doc, [itemId], entered)
      if (e.shiftKey) {
        const has = s.selection.includes(itemId)
        select(has ? s.selection.filter((x) => !ids.includes(x)) : [...new Set([...s.selection, ...ids])])
      } else if (!s.selection.includes(itemId)) {
        select(ids)
      }
    }

    switch (kind) {
      case 'check':
        // The round control on an action: one click marks the action as done, or not done.
        // It acts on release, and only if the pointer did not move: a drag from it moves the node.
        // The second click of a double-click does not change it back.
        select([id])
        gesture.current = { type: 'move', start: p.world, base: { [id]: { x: s.doc.nodes[id].x, y: s.doc.nodes[id].y } }, moved: false, toggle: id }
        return
      case 'plus':
        gesture.current = { type: 'connect', from: id, start: p.screen, moved: false }
        return
      case 'bend': {
        // The handle can be away from the middle of the edge (see bendHandlePoint).
        // The offset keeps the edge still at the start of the drag.
        const path = pathOf(s.doc.edges[id], s.doc.nodes)
        if (!path) return
        beginGesture()
        gesture.current = { type: 'bend', edge: id, grab: { x: p.world.x - path.mid.x, y: p.world.y - path.mid.y } }
        return setMode('bend edge')
      }
      case 'width': {
        const node = s.doc.nodes[id]
        beginGesture()
        gesture.current = { type: 'width', node: id, side: side === 'l' ? 'l' : 'r', base: { ...node }, start: p.world }
        return setMode('set width')
      }
      case 'corner': {
        // A corner scales the box and its text together. The opposite corner stays where it is.
        const node = s.doc.nodes[id]
        const sx = side?.includes('l') ? -1 : 1
        const sy = side?.includes('t') ? -1 : 1
        beginGesture()
        gesture.current = {
          type: 'scale',
          node: id,
          base: { ...node },
          anchor: cornerOf(node, -sx, -sy),
          corner: cornerOf(node, sx, sy),
        }
        return setMode('scale')
      }
      case 'rotate': {
        const node = s.doc.nodes[id]
        const c = center(node)
        beginGesture()
        gesture.current = { type: 'rotate', node: id, center: c, grab: angleTo(c, p.world), base: node.rotation ?? 0 }
        return setMode('rotate')
      }
      case 'card': {
        pick(id)
        const edge = s.doc.edges[id]
        const path = pathOf(edge, s.doc.nodes)
        if (!edge.card || !path) return
        beginGesture()
        gesture.current = {
          type: 'card',
          edge: id,
          grab: { x: p.world.x - (path.anchor.x + edge.card.dx), y: p.world.y - (path.anchor.y + edge.card.dy) },
        }
        return setMode('move card')
      }
      case 'edge':
        return pick(id)
      case 'node': {
        pick(id)
        const now = getState()
        const base: Record<Id, Point> = {}
        for (const nid of now.selection) {
          const n = now.doc.nodes[nid]
          if (n) base[nid] = { x: n.x, y: n.y }
        }
        gesture.current = { type: 'move', start: p.world, base, moved: false }
        return
      }
      default:
        if (s.enteredGroup) useStore.setState({ enteredGroup: null })
        if (!e.shiftKey) select([])
        gesture.current = { type: 'marquee', start: p.screen, keep: e.shiftKey ? s.selection : [] }
    }
  }

  const onPointerMove = (e: ReactPointerEvent) => {
    const g = gesture.current
    if (g.type === 'none') return
    const p = pointOf(e)
    const s = getState()
    switch (g.type) {
      case 'pan':
        useStore.setState({ view: { ...g.view, x: g.view.x + p.screen.x - g.start.x, y: g.view.y + p.screen.y - g.start.y } })
        return
      case 'move': {
        const dx = p.world.x - g.start.x
        const dy = p.world.y - g.start.y
        if (!g.moved) {
          if (Math.hypot(dx, dy) * s.view.k < 3) return
          g.moved = true
          beginGesture()
          setMode('move')
        }
        preview((d) => {
          const next = { ...d.nodes }
          for (const [id, base] of Object.entries(g.base)) {
            if (next[id]) next[id] = { ...next[id], x: Math.round(base.x + dx), y: Math.round(base.y + dy) }
          }
          return { ...d, nodes: next }
        })
        return
      }
      case 'marquee': {
        const box = {
          x: Math.min(g.start.x, p.screen.x),
          y: Math.min(g.start.y, p.screen.y),
          w: Math.abs(p.screen.x - g.start.x),
          h: Math.abs(p.screen.y - g.start.y),
        }
        if (box.w < 3 && box.h < 3) return
        setMode('select')
        setMarquee(box)
        const world = { x: (box.x - s.view.x) / s.view.k, y: (box.y - s.view.y) / s.view.k, w: box.w / s.view.k, h: box.h / s.view.k }
        const hits: Id[] = Object.values(s.doc.nodes).filter((n) => boxesOverlap(n, world)).map((n) => n.id)
        for (const edge of Object.values(s.doc.edges)) {
          const path = pathOf(edge, s.doc.nodes)
          if (path && boxesOverlap({ x: path.mid.x, y: path.mid.y, w: 0, h: 0 }, world)) hits.push(edge.id)
        }
        select([...new Set([...g.keep, ...withGroups(s.doc, hits, null)])])
        return
      }
      case 'bend': {
        const edge = s.doc.edges[g.edge]
        const a = s.doc.nodes[edge.parent]
        const b = s.doc.nodes[edge.child]
        const through = { x: p.world.x - g.grab.x, y: p.world.y - g.grab.y }
        preview((d) => patchEdge(d, g.edge, { bend: bendFromPoint(center(a), center(b), through) }))
        return
      }
      case 'card': {
        const edge = s.doc.edges[g.edge]
        const path = pathOf(edge, s.doc.nodes)
        if (!edge.card || !path) return
        const card = { ...edge.card, dx: Math.round(p.world.x - g.grab.x - path.anchor.x), dy: Math.round(p.world.y - g.grab.y - path.anchor.y) }
        preview((d) => patchEdge(d, g.edge, { card }))
        return
      }
      case 'width': {
        // The drag counts along the width of the box, also when the box is turned.
        // The side that you do not drag stays where it is.
        const turn = ((g.base.rotation ?? 0) * Math.PI) / 180
        const axis = { x: Math.cos(turn), y: Math.sin(turn) }
        const along = (p.world.x - g.start.x) * axis.x + (p.world.y - g.start.y) * axis.y
        const least = 120 * Math.min(1, (g.base as GoalNode).scale ?? 1)
        const w = Math.max(least, Math.round(g.side === 'r' ? g.base.w + along : g.base.w - along))
        const shift = ((w - g.base.w) / 2) * (g.side === 'r' ? 1 : -1)
        const c = center(g.base)
        const box = { ...g.base, w, x: c.x + axis.x * shift - w / 2, y: c.y + axis.y * shift - g.base.h / 2 }
        // A new width can give the text more or fewer lines. The box then grows as measureNode does it.
        preview((d) => {
          const grown = grownTo(box, d.nodes[g.node].h, d.settings.direction === 'up')
          return patchNode(d, g.node, { w, x: grown.x, y: grown.y })
        })
        return
      }
      case 'scale': {
        // The factor is the part of the diagonal from the fixed corner to the pointer.
        // This works at each angle of the box.
        const dx = g.corner.x - g.anchor.x
        const dy = g.corner.y - g.anchor.y
        const raw = ((p.world.x - g.anchor.x) * dx + (p.world.y - g.anchor.y) * dy) / (dx * dx + dy * dy || 1)
        const old = g.base.scale ?? 1
        let scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, old * raw))
        // The normal size holds the pointer for a moment, so that it is easy to get back.
        if (Math.abs(scale - 1) < 0.04) scale = 1
        const f = scale / old
        const c = center(g.base)
        const cx = g.anchor.x + (c.x - g.anchor.x) * f
        const cy = g.anchor.y + (c.y - g.anchor.y) * f
        const w = Math.round(g.base.w * f)
        const h = g.base.h * f
        preview((d) => patchNode(d, g.node, { scale: scale === 1 ? undefined : Math.round(scale * 1000) / 1000, w, h, x: Math.round(cx - w / 2), y: Math.round(cy - h / 2) }))
        return
      }
      case 'rotate': {
        let rotation = g.base + angleTo(g.center, p.world) - g.grab
        rotation = ((((rotation + 180) % 360) + 360) % 360) - 180
        if (e.shiftKey) {
          rotation = Math.round(rotation / 15) * 15
        } else {
          // The node stops at each quarter turn, so that level text is easy to get back.
          const quarter = Math.round(rotation / 90) * 90
          rotation = Math.abs(rotation - quarter) < 4 ? quarter : Math.round(rotation)
        }
        if (rotation === -180) rotation = 180
        preview((d) => turnNode(d, g.node, rotation))
        return
      }
      case 'connect': {
        if (!g.moved) {
          if (Math.hypot(p.screen.x - g.start.x, p.screen.y - g.start.y) < 4) return
          g.moved = true
          setMode('connect')
        }
        const under = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-kind="node"]')
        const target = under && under.dataset.id !== g.from ? (under.dataset.id as Id) : null
        setLink({ from: g.from, to: p.world, target, bad: target ? connectionProblem(s.doc, g.from, target)?.reason === 'loop' : false })
        return
      }
    }
  }

  const onPointerUp = (e: ReactPointerEvent) => {
    const g = gesture.current
    gesture.current = { type: 'none' }
    const el = ref.current as HTMLDivElement
    if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId)
    if (g.type === 'pan' && g.tap !== undefined) {
      const at = pointOf(e).screen
      if (Math.hypot(at.x - g.start.x, at.y - g.start.y) < 4) {
        const s = getState()
        select(g.tap ? withGroups(s.doc, [g.tap], s.enteredGroup) : [])
      }
    }
    if (g.type === 'connect') {
      const current = linkRef.current
      let created: Id | null = null
      if (!g.moved) created = addChild(g.from)
      else if (current?.target) connect(g.from, current.target)
      else created = addChild(g.from, pointOf(e).world)
      if (created) reveal(created)
    }
    if (g.type === 'move' || g.type === 'bend' || g.type === 'card' || g.type === 'width' || g.type === 'scale' || g.type === 'rotate') endGesture()
    if (g.type === 'move' && g.toggle && !g.moved) {
      if (lastCheck.id !== g.toggle || e.timeStamp - lastCheck.at > 400) toggleDone()
      lastCheck = { id: g.toggle, at: e.timeStamp }
    }
    setMarquee(null)
    setLink(null)
    setMode('idle')
  }

  // A right-click opens a menu of the usual commands, at the pointer.
  const onContextMenu = (e: ReactMouseEvent) => {
    e.preventDefault()
    if ((e.target as HTMLElement).closest('textarea')) return
    if (getState().editing) stopEditing()
    const { kind, id } = hitOf(e.target as HTMLElement)
    const p = pointOf(e)
    const s = getState()
    const item = kind === 'node' || kind === 'plus' || kind === 'check' || kind === 'width' || kind === 'rotate' ? 'node' : kind === 'edge' || kind === 'card' || kind === 'bend' ? 'edge' : 'canvas'
    if (item === 'canvas') select([])
    else if (!s.selection.includes(id)) select(withGroups(s.doc, [id], s.enteredGroup))
    setMenu({ x: p.screen.x, y: p.screen.y, world: p.world, kind: item, byPointer: e.timeStamp - menuPress.current < 1500 })
  }

  const onDoubleClick = (e: ReactMouseEvent) => {
    // The Hand tool only looks: a double-click does not edit or add.
    if (getState().tool === 'hand') return
    const under = document.elementFromPoint(e.clientX, e.clientY)
    if (under?.closest('textarea')) return
    const { kind, id } = hitOf(under)
    const s = getState()
    // The second click of a double-click on a done control does not open the text editor.
    if (lastCheck.id === id && e.timeStamp - lastCheck.at < 500) return
    if (kind === 'node') {
      const node = s.doc.nodes[id]
      if (node.groupId && s.enteredGroup !== node.groupId) {
        // The first double-click goes into the group. The second one starts the text edit.
        useStore.setState({ enteredGroup: node.groupId, selection: [id] })
        return
      }
      select([id])
      startEditing({ kind: 'node', id })
    } else if (kind === 'rotate') {
      // A double-click on the rotate handle makes the node level again.
      if (s.doc.nodes[id]?.rotation) commit((d) => turnNode(d, id, 0))
    } else if (kind === 'corner') {
      // A double-click on a corner gives the box and its text the normal size again.
      if (s.doc.nodes[id]?.scale) commit((d) => scaleNode(d, id, 1))
    } else if (kind === 'edge' || kind === 'card' || kind === 'bend') {
      // The bend handle is on the middle of the edge, where a double-click on the edge
      // usually lands. Thus it does the same as the edge: it opens the text card.
      select([id])
      startEditing({ kind: 'card', id })
    } else if (!kind && (under === ref.current || under?.closest('.cp-world, .cp-foliage'))) {
      // The empty canvas: a new root goal starts here.
      addRoot(pointOf(e).world)
    }
  }

  const loop = refusal ? { nodes: new Set(refusal.nodes), edges: new Set(refusal.edges) } : null

  // The focus view. One selected node or edge: the items that are not related to it are dimmed.
  // They stay in their places, and a click on one of them moves the focus there.
  // A selection of more items, or a drag to connect, shows all the items.
  const focusPrefs = useStore((s) => s.focus)
  const tool = useStore((s) => s.tool)
  const focusFrom = useMemo(() => {
    if (selection.length !== 1) return null
    const id = selection[0]
    if (doc.nodes[id]) return { up: id, down: id }
    const edge = doc.edges[id]
    return edge ? { up: edge.parent, down: edge.child, edge: id } : null
  }, [selection, doc.nodes, doc.edges])
  const focus = useMemo(() => {
    if (!focusPrefs.on || !focusFrom || mode === 'connect') return null
    const found = focusOf(doc, focusFrom, focusPrefs.mode, focusPrefs.levels[focusPrefs.mode])
    // When all items are related, nothing is dimmed.
    if (found.nodes.size === nodes.length && found.edges.size === edges.length) return null
    return found
  }, [focusPrefs, focusFrom, doc, mode, nodes.length, edges.length])
  // The leaves belong to a node or to a branch. One style rule dims them, so that the
  // leaves are not made again for each click.
  const foliageDim = useMemo(() => {
    if (!focus || look !== 'tree') return ''
    const clear = [...focus.nodes, ...focus.edges].map((id) => `[data-of="${CSS.escape(id)}"]`).join(',')
    return `.cp-focusing .cp-foliage [data-of]{opacity:var(--dim)}` + (clear ? `.cp-focusing .cp-foliage :is(${clear}){opacity:1}` : '')
  }, [focus, look])
  const singleEdge = selection.length === 1 && doc.edges[selection[0]] ? doc.edges[selection[0]] : null
  const handlePath = singleEdge ? paths[singleEdge.id] : null
  const handlePoint = singleEdge && handlePath ? (reasons ? bendHandlePoint(singleEdge, handlePath) : handlePath.mid) : null

  // The dashed outline of each group that is selected or entered.
  const groupBoxes = useMemo(() => {
    const ids = new Set<Id>()
    for (const id of selection) {
      const groupId = (doc.nodes[id] ?? doc.edges[id])?.groupId
      if (groupId) ids.add(groupId)
    }
    if (enteredGroup) ids.add(enteredGroup)
    return [...ids]
      .map((groupId) => ({ groupId, box: boundsOf(nodes.filter((n) => n.groupId === groupId)) }))
      .filter((g): g is { groupId: Id; box: Box } => g.box !== null)
  }, [selection, enteredGroup, nodes, doc.nodes, doc.edges])

  const linkFrom = link ? doc.nodes[link.from] : null

  return (
    <main
      className={`cp-stage cp-look-${look} cp-art-${look === 'tree' ? art : 'none'} cp-dir-${up ? 'up' : 'down'}${view.k < 0.5 ? ' cp-far' : ''}${focus ? ' cp-focusing' : ''}`}
      aria-label="Canvas"
      style={look === 'tree' ? (stage.vars as CSSProperties) : undefined}
      {...(look === 'tree' ? stage.data : {})}
    >
      <div
        ref={ref}
        className={`cp-viewport cp-mode-${mode.replace(' ', '-')} cp-tool-${tool}`}
        data-testid="canvas"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onDoubleClick={onDoubleClick}
        onContextMenu={onContextMenu}
      >
        <div
          className="cp-world"
          // --hs keeps the handles of a node at about one size on the screen, at each zoom level.
          style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})`, '--hs': Math.min(2.2, Math.max(0.25, 1 / view.k)) } as CSSProperties}
        >
          {foliageDim && <style>{foliageDim}</style>}
          {look === 'tree' && <Foliage nodes={nodes} roles={roles} up={up} art={art} twigs={twigs} />}
          {edges.map((edge) =>
            paths[edge.id] ? (
              <EdgeView
                key={edge.id}
                edge={edge}
                path={paths[edge.id]}
                selected={selected.has(edge.id)}
                danger={loop?.edges.has(edge.id) ?? false}
                zIndex={rank[edge.id]}
                arrow={edge.arrowhead ?? doc.settings.arrowhead}
                look={look}
                art={art}
                reasons={reasons}
                load={tree.main.has(edge.id) ? tree.loads[edge.child] : 0}
                tones={branchTones(roles[edge.parent], roles[edge.child], art).join(' ')}
                tip={roles[edge.child] === 'leaf'}
                dim={focus ? !focus.edges.has(edge.id) : false}
              />
            ) : null,
          )}
          {nodes.map((node) => (
            <NodeView
              key={node.id}
              node={node}
              role={roles[node.id]}
              selected={selected.has(node.id)}
              solo={selection.length === 1 && selection[0] === node.id}
              editing={editing?.kind === 'node' && editing.id === node.id}
              danger={loop?.nodes.has(node.id) ?? false}
              target={link?.target === node.id ? (link.bad ? 'bad' : 'good') : null}
              zIndex={rank[node.id]}
              look={look}
              art={art}
              up={up}
              load={tree.loads[node.id] ?? 1}
              dim={focus ? !focus.nodes.has(node.id) : false}
              level={levels[node.id] ?? 1}
            />
          ))}
          {edges.map((edge) =>
            edge.card && paths[edge.id] && (reasons || (editing?.kind === 'card' && editing.id === edge.id)) ? (
              <CardView
                key={edge.id}
                edge={edge}
                mid={paths[edge.id].anchor}
                selected={selected.has(edge.id)}
                editing={editing?.kind === 'card' && editing.id === edge.id}
                dim={focus ? !focus.edges.has(edge.id) && !(editing?.kind === 'card' && editing.id === edge.id) : false}
              />
            ) : null,
          )}
          {groupBoxes.map(({ groupId, box }) => (
            <div
              key={groupId}
              className={`cp-group ${groupId === enteredGroup ? 'cp-group-entered' : ''}`}
              style={{ left: box.x - 10, top: box.y - 10, width: box.w + 20, height: box.h + 20 }}
            />
          ))}
          <svg className="cp-overlay">
            {refusal && doc.nodes[refusal.from] && doc.nodes[refusal.to] && (
              <line
                {...lineProps(center(doc.nodes[refusal.from]), center(doc.nodes[refusal.to]))}
                stroke={DANGER}
                strokeWidth={3 / view.k}
                strokeDasharray={`${9 / view.k} ${7 / view.k}`}
                strokeLinecap="round"
              />
            )}
            {link && linkFrom && (
              <line
                {...lineProps({ x: linkFrom.x + linkFrom.w / 2, y: up ? linkFrom.y : linkFrom.y + linkFrom.h }, link.to)}
                stroke={link.bad ? DANGER : ACCENT}
                strokeWidth={2 / view.k}
                strokeDasharray={`${6 / view.k} ${5 / view.k}`}
                strokeLinecap="round"
              />
            )}
          </svg>
          {singleEdge && handlePoint && !editing && (
            <div
              className={`cp-bend ${singleEdge.bend ? 'cp-bend-set' : ''}`}
              data-kind="bend"
              data-id={singleEdge.id}
              title="Drag to bend the edge"
              style={{ left: handlePoint.x, top: handlePoint.y, transform: `translate(-50%, -50%) scale(${1 / view.k})` }}
            />
          )}
        </div>
        {marquee && <div className="cp-marquee" style={{ left: marquee.x, top: marquee.y, width: marquee.w, height: marquee.h }} />}
      </div>
      {menu && <ContextMenu at={menu} roles={roles} close={() => setMenu(null)} />}
      <Announce roles={roles} />
      {nodes.length === 0 && <EmptyState />}
      {!editing && <SelectionToolbar roles={roles} />}
      <StatusBar mode={editing ? 'edit text' : mode} focused={focus?.nodes ?? null} />
      {look === 'tree' && <ArtPicker />}
    </main>
  )
}

/** The last press on a done control. A fast second press on the same control is ignored. */
let lastCheck: { id: Id; at: number } = { id: '', at: -Infinity }

function isTextEntry(el: HTMLElement): boolean {
  if (el.closest('textarea, select')) return true
  const input = el.closest('input')
  return input !== null && !['color', 'checkbox', 'radio', 'range', 'button'].includes(input.type)
}

/** The measured height of each text card. The bend handle uses it to stay out of the card. */
const cardHeights = new Map<Id, number>()

/**
 * The position of the bend handle. It is on the middle of the edge, unless the text
 * card is there. Then it goes along the edge, toward the parent, to the first point
 * that is clear of the card. Thus a pointer-down in the card always moves the card.
 */
function bendHandlePoint(edge: GoalEdge, path: EdgePath): Point {
  const card = edge.card
  if (!card) return path.mid
  const margin = 14
  const halfW = card.w / 2 + margin
  const halfH = (cardHeights.get(edge.id) ?? 44) / 2 + margin
  const cx = path.anchor.x + card.dx
  const cy = path.anchor.y + card.dy
  const clear = (p: Point) => Math.abs(p.x - cx) > halfW || Math.abs(p.y - cy) > halfH
  for (const t of [0.5, 0.44, 0.38, 0.32, 0.26, 0.2, 0.14, 0.08]) {
    const p = path.pointAt(t)
    if (clear(p)) return p
  }
  return path.pointAt(0.08)
}

function lineProps(a: Point, b: Point) {
  return { x1: a.x, y1: a.y, x2: b.x, y2: b.y }
}

// ---------------------------------------------------------------------------
// Node
// ---------------------------------------------------------------------------

interface NodeViewProps {
  node: GoalNode
  art: Art
  role: Role
  selected: boolean
  /** True if this node is the only item in the selection. Then its handles show. */
  solo: boolean
  editing: boolean
  danger: boolean
  target: 'good' | 'bad' | null
  zIndex: number
  look: Look
  up: boolean
  load: number
  /** The focus view dims this node: it is not related to the selected item. */
  dim: boolean
  /** 1 for a root, 2 for the goals below it, and so on. */
  level: number
}

/** A knot is not a perfect oval: each one has its own small irregular shape. */
function knotShape(id: Id): string {
  const next = steady(id)
  const r = () => Math.round(44 + next() * 12)
  const h = [r(), r(), r(), r()]
  const v = [r(), r(), r(), r()]
  return `${h[0]}% ${100 - h[0]}% ${h[2]}% ${100 - h[2]}% / ${v[0]}% ${v[1]}% ${100 - v[1]}% ${100 - v[0]}%`
}

/** The width of the wood that carries a number of leaves. More leaves: thicker wood. */
function woodWidth(load: number): number {
  return 8 + 12 * Math.sqrt(Math.max(1, load))
}

const NodeView = memo(function NodeView({ node, art, role, selected, solo, editing, danger, target, zIndex, look, up, load, dim, level }: NodeViewProps) {
  const ref = useRef<HTMLDivElement>(null)
  const text = useRef<HTMLDivElement>(null)
  const style = resolveNodeStyle(role, node.style, look, node.done, art)
  // The box turns with its text, about its centre. The edges attach to the turned border.
  const angle = node.rotation ?? 0
  // A scaled node is drawn at its base size, and a CSS scale makes it the size of its box.
  // Thus the text, the space around it, and the box change together, and the lines of text stay the same.
  const ns = node.scale ?? 1

  // The height of the node follows its text. A turn does not change it: offsetHeight is the
  // height before the turn and before the scale.
  useLayoutEffect(() => {
    const el = ref.current as HTMLDivElement
    const observer = new ResizeObserver(() => measureNode(node.id, el.offsetHeight * ns))
    observer.observe(el)
    return () => observer.disconnect()
  }, [node.id, ns])

  // A layout or an undo can give the node a size that is not the size of its text.
  // Thus each render compares the two. Without this, the edges attach to a box that does not show.
  useLayoutEffect(() => {
    const el = ref.current as HTMLDivElement
    measureNode(node.id, el.offsetHeight * ns)
    // In Minimal mode the text is narrower than the box. The done control goes next to the
    // text, but not on the width handle at the left side of the box. (A turned box: the
    // screen position of the text does not give this distance, so the control stays outside.)
    const title = el.querySelector('.cp-title')
    if (role === 'leaf' && look === 'plain' && !angle && title instanceof HTMLDivElement && el.offsetWidth > 0) {
      const range = document.createRange()
      range.selectNodeContents(title)
      const scale = el.getBoundingClientRect().width / el.offsetWidth
      const start = (range.getBoundingClientRect().left - el.getBoundingClientRect().left) / scale
      el.style.setProperty('--check-left', `${start >= 62 ? Math.round(start - 30) : -36}px`)
    } else {
      el.style.removeProperty('--check-left')
    }
  })

  const classes = ['cp-node', `cp-role-${role}`]
  if (selected) classes.push('cp-selected')
  if (solo) classes.push('cp-solo')
  if (editing) classes.push('cp-editing')
  if (dim && !danger) classes.push('cp-dim')
  if (danger || target === 'bad') classes.push('cp-danger')
  if (target === 'good') classes.push('cp-target')
  if (node.done) classes.push('cp-done')
  if (angle) classes.push('cp-turned')

  const trunk = look === 'tree' && role === 'root'
  const trunkWidth = woodWidth(load) * 1.3 * ART[art].thickness
  return (
    <>
      {/*
       * The trunk is a separate element before the root, so that the root paints over its top
       * end at each angle. It does not turn with the root, and it grows with the scale of the root.
       */}
      {trunk && (
        <div
          className={`cp-trunk-at${dim && !danger ? ' cp-dim' : ''}`}
          style={{
            left: node.x + node.w / 2,
            top: node.y + node.h / 2,
            zIndex,
            '--ns': ns,
            '--trunk-d': `${trunkReach(node.w, node.h, angle, (trunkWidth / 2) * ns)}px`,
          } as CSSProperties}
        >
          <Trunk width={trunkWidth} color={node.style.fill ?? ART[art].woodDark} ground={up} art={art} />
        </div>
      )}
    <div
      ref={ref}
      className={classes.join(' ')}
      data-kind="node"
      data-id={node.id}
      data-role={role}
      data-level={level}
      style={{
        // The base box has the same centre as the drawn box.
        left: node.x + node.w / 2 - node.w / ns / 2,
        top: node.y + node.h / 2 - node.h / ns / 2,
        width: node.w / ns,
        transform: angle || ns !== 1 ? `rotate(${angle}deg) scale(${ns})` : undefined,
        '--ns': ns,
        zIndex,
        // In Minimal mode the style sheet gives the box the colour of the canvas.
        // In Tree mode a goal is a knot of wood, lighter for each level away from the root,
        // and an action is in a cluster of leaves (the leaves draw it, behind the text).
        backgroundColor: look === 'plain' ? undefined : look === 'tree' && role === 'leaf' ? 'transparent' : look === 'tree' && !node.style.fill ? knotFill(art, level) : style.fill,
        '--knot': look === 'tree' ? knotShape(node.id) : undefined,
        // The base width: the text space inside an oval is a part of it.
        '--nw': `${node.w / ns}px`,
        borderColor: style.stroke,
        color: style.text,
      } as CSSProperties}
    >
      <span className="cp-level" title={`Level ${level}${level === 1 ? ': a root' : ''}`} aria-label={`Level ${level}`}>
        {level}
      </span>
      <div ref={text} className="cp-text">
        {editing ? (
          <NodeEditor node={node} />
        ) : (
          <>
            <div className="cp-title">
              {node.done && <DoneMark id={node.id} />}
              {node.title || <span className="cp-empty">Untitled</span>}
            </div>
            {node.notes && <div className="cp-notes">{node.notes}</div>}
          </>
        )}
      </div>
      {!editing && (
        <>
          <span className="cp-plus" data-kind="plus" data-id={node.id} title="Click to add a child. Drag to connect.">
            +
          </span>
          {/* A done action has its mark before the title: that mark is the control, and there is no second one. */}
          {role === 'leaf' && !node.done && (
            <span className="cp-check" data-kind="check" data-id={node.id} title="Mark as done  D">
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <path d="M4.2 8.3l2.5 2.5 5.1-5.4" />
              </svg>
            </span>
          )}
          {solo && (
            <>
              <span className="cp-width cp-width-l" data-kind="width" data-id={node.id} data-side="l" title="Drag to set the width" />
              <span className="cp-width cp-width-r" data-kind="width" data-id={node.id} data-side="r" title="Drag to set the width" />
              {(['tl', 'tr', 'bl', 'br'] as const).map((corner) => (
                <span
                  key={corner}
                  className={`cp-corner cp-corner-${corner}`}
                  data-kind="corner"
                  data-id={node.id}
                  data-side={corner}
                  title="Drag to scale the box and its text. Double-click for the normal size."
                />
              ))}
              <span
                className="cp-rotate"
                data-kind="rotate"
                data-id={node.id}
                title="Drag to turn the node. Hold Shift for steps of 15 degrees. Double-click to make it level."
              >
                <svg viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M2.4 3h6.4M5.6 3v7.2" />
                  <path d="M8.6 13.4a4.8 4.8 0 0 0 4.8-4.8" />
                  <path d="M11.6 10.4l1.8-1.9 1.8 1.9" />
                </svg>
              </span>
            </>
          )}
        </>
      )}
    </div>
    </>
  )
})

/** The direction from a centre to a point, in degrees. */
/**
 * How far the trunk goes from the centre of its root before it shows: the shortest distance,
 * straight down, from the centre line of the box to its border, on the full width of the
 * trunk end. Thus the top end of the trunk stays under the root at each angle.
 */
function trunkReach(w: number, h: number, degrees: number, half: number): number {
  const a = (degrees * Math.PI) / 180
  const sin = Math.sin(a)
  const cos = Math.cos(a)
  // The largest t at which the point (offset, t) is in the turned box, in one direction of the box.
  const exit = (offset: number, s: number, c: number, size: number) => {
    if (Math.abs(s) < 1e-6) return Math.abs(offset * c) <= size / 2 ? Infinity : 0
    return Math.max((size / 2 - offset * c) / s, (-size / 2 - offset * c) / s)
  }
  let reach = Infinity
  for (const offset of [-half, 0, half]) {
    // In the frame of the box, the point (offset, t) is at (offset·cos + t·sin, -offset·sin + t·cos).
    reach = Math.min(reach, exit(offset, sin, cos, w), exit(-offset, cos, sin, h))
  }
  return Math.max(0, Math.round(reach * 10) / 10)
}

/** The smallest and the largest scale that a corner drag gives a node. */
const MIN_SCALE = 0.5
const MAX_SCALE = 3

/** A corner of a box, turned with the box: sx and sy are -1 (left, top) or 1 (right, bottom). */
function cornerOf(box: Box, sx: number, sy: number): Point {
  const c = center(box)
  const a = ((box.rotation ?? 0) * Math.PI) / 180
  const lx = (sx * box.w) / 2
  const ly = (sy * box.h) / 2
  return { x: c.x + lx * Math.cos(a) - ly * Math.sin(a), y: c.y + lx * Math.sin(a) + ly * Math.cos(a) }
}

function angleTo(c: Point, p: Point): number {
  return (Math.atan2(p.y - c.y, p.x - c.x) * 180) / Math.PI
}

/** The check mark of an action that is done. */
/** The mark before the title of a done action. A click on it marks the action as not done. */
function DoneMark({ id }: { id: Id }) {
  return (
    <svg className="cp-done-mark" viewBox="0 0 16 16" aria-label="Done" data-kind="check" data-id={id}>
      <title>Mark as not done  D</title>
      <circle cx="8" cy="8" r="7.25" />
      <path d="M4.6 8.3 7 10.6 11.4 5.7" />
    </svg>
  )
}

/**
 * The trunk of a tree, on the side of a root node that is away from its branches. It gets
 * wide at the ground and divides into roots. It belongs to its node, thus it moves with the node.
 */
function Trunk({ width, color, ground, art }: { width: number; color: string; ground: boolean; art: Art }) {
  const id = useId()
  const a = width / 2
  const b = a * 1.9
  const H = 150
  // The top end is under the root (see trunkReach). A little more length closes the joint.
  const top = -2
  const d = [
    `M ${-a} ${top}`,
    `C ${-a} ${H * 0.55}, ${-a * 1.08} ${H * 0.82}, ${-b} ${H}`,
    `C ${-b - 22} ${H + 3}, ${-b - 46} ${H + 4}, ${-b - 78} ${H + 13}`,
    `C ${-b - 44} ${H + 13}, ${-b - 14} ${H + 15}, ${-b * 0.5} ${H + 9}`,
    `C ${-b * 0.2} ${H + 14}, ${b * 0.2} ${H + 14}, ${b * 0.5} ${H + 9}`,
    `C ${b + 14} ${H + 15}, ${b + 44} ${H + 13}, ${b + 78} ${H + 13}`,
    `C ${b + 46} ${H + 4}, ${b + 22} ${H + 3}, ${b} ${H}`,
    `C ${a * 1.08} ${H * 0.82}, ${a} ${H * 0.55}, ${a} ${top}`,
    'Z',
  ].join(' ')
  return (
    <svg className="cp-trunk" viewBox="-170 0 340 190" aria-hidden="true">
      <defs>
        <radialGradient id={`${id}-ground`}>
          <stop offset="0" stopColor="#5a4532" stopOpacity="0.34" />
          <stop offset="1" stopColor="#5a4532" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}-round`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0.17" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.2" />
        </linearGradient>
      </defs>
      {/* Roots at the top: the trunk goes up from the root. */}
      <g transform={ground ? undefined : 'translate(0 190) scale(1 -1)'}>
        {ground && ART[art].shadow && <ellipse cx="0" cy={H + 12} rx="168" ry="19" fill={`url(#${id}-ground)`} />}
        <path d={d} fill={ART[art].woodFill === 'metal' ? 'url(#cp-metal)' : color} />
        {ART[art].woodFill === 'hatch' && <path d={d} fill="url(#cp-hatch)" />}
        {ART[art].woodFill === 'round' && <path d={d} fill={`url(#${id}-round)`} />}
      </g>
    </svg>
  )
}


/** Numbers from 0 to 1 that are always the same for one seed. */
function steady(seed: string): () => number {
  let h = 2166136261
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619)
  return () => {
    h = (h + 0x6d2b79f5) | 0
    let t = Math.imul(h ^ (h >>> 15), h | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * The crown of the tree: soft, round groups of leaves behind each action and each branch.
 * From a distance they join into one crown. Each group belongs to its node and moves with it.
 * An action that is done has fruit below it.
 */
interface Twig {
  id: Id
  toLeaf: boolean
  /** Points along the branch, from the goal (0) to the child (last). */
  points: Point[]
}

const Foliage = memo(function Foliage({ nodes, roles, up, art, twigs }: { nodes: GoalNode[]; roles: Record<Id, Role>; up: boolean; art: Art; twigs: Twig[] }) {
  const a = ART[art]
  const groups: { key: string; of: Id; x: number; y: number; r: number; tone: number }[] = []
  const leaves: { key: string; of: Id; x: number; y: number; length: number; angle: number; tone: number }[] = []
  const clumps: { key: string; of: Id; d: string; fill: string }[] = []
  const clumpTone = clumpFill(art)
  const fruitFill = artRoles(art).fruit.fill
  const fruit: { key: string; of: Id; x: number; y: number; r: number; angle: number }[] = []
  const density = a.density ?? 1
  const [shortest, longest] = a.leafLength ?? [12, 22]
  const leafLength = (r: number) => shortest + r * (longest - shortest)
  const masses = a.blobs ?? a.wash
  for (const node of nodes) {
    const role = roles[node.id]
    if (role === 'root') continue
    const next = steady(node.id)
    const cx = node.x + node.w / 2
    const cy = node.y + node.h / 2
    const leaf = role === 'leaf'
    if (masses) {
      // Soft round masses. A wash has fewer, larger and paler ones.
      const wash = !a.blobs
      const count = wash ? (leaf ? 4 : 2) : leaf ? 8 : 4
      for (let i = 0; i < count; i++) {
        const r = (leaf ? 46 : 60) + next() * 44 + (wash ? 14 : 0)
        const dx = (next() - 0.5) * node.w * (leaf ? 1.0 : 0.85)
        // Most of the leaves are on the side where the tree grows.
        const lift = (next() * 1.9 - 0.55) * (node.h / 2 + 42)
        groups.push({ key: `${node.id}-${i}`, of: node.id, x: cx + dx, y: cy + (up ? -lift : lift), r, tone: Math.floor(next() * 4) })
      }
    }
    if (leaf) {
      // An action is in a cluster of leaves: a pale oval with a scalloped edge, as a clump of
      // leaves has, and single leaves that grow out from its edge.
      const rx = node.w / 2 + 6
      const ry = node.h / 2 + 8
      const fill = node.style.fill ?? (node.done ? fruitFill : clumpTone)
      clumps.push({ key: `${node.id}-c`, of: node.id, d: clumpPath(cx, cy, rx, ry, next), fill })
      if (a.leaves) {
        const count = Math.round(((Math.PI * (rx + ry)) / 26) * density)
        const start = next() * Math.PI * 2
        for (let i = 0; i < count; i++) {
          const t = start + (i / count) * Math.PI * 2 + (next() - 0.5) * 0.25
          const k = 0.97 + next() * 0.08
          const x = cx + Math.cos(t) * rx * k
          const y = cy + Math.sin(t) * ry * k
          // The leaf points out from the cluster, at about a right angle to its edge.
          const normal = (Math.atan2(Math.sin(t) / ry, Math.cos(t) / rx) * 180) / Math.PI
          leaves.push({ key: `${node.id}-l${i}`, of: node.id, x, y, length: leafLength(next()) * 0.9, angle: normal + (next() - 0.5) * 70, tone: Math.floor(next() * 4) })
        }
      }
    }
    if (leaf && node.done && a.fruit) {
      for (let i = 0; i < 3; i++) {
        const x = cx + (next() - 0.5) * node.w * 0.8
        const hang = 9 + next() * 9
        const y = up ? node.y + node.h + hang : node.y - hang
        fruit.push({ key: `${node.id}-f${i}`, of: node.id, x, y, r: (6.5 + next() * 2.5) * a.fruitSize, angle: (next() - 0.5) * 16 })
      }
    }
  }
  if (a.leaves) {
    // Single leaves on the wood: in pairs along the outer part of each branch, as on a real twig.
    for (const twig of twigs) {
      const next = steady(twig.id)
      const count = Math.round((twig.toLeaf ? 16 : 7) * density)
      const last = twig.points.length - 1
      for (let i = 0; i < count; i++) {
        const t = 0.42 + 0.56 * Math.sqrt(next())
        const at = t * last
        const k = Math.min(last - 1, Math.floor(at))
        const p = twig.points[k]
        const q = twig.points[k + 1]
        const f = at - k
        const along = (Math.atan2(q.y - p.y, q.x - p.x) * 180) / Math.PI
        const side = i % 2 === 0 ? 1 : -1
        leaves.push({
          key: `${twig.id}-t${i}`,
          of: twig.id,
          x: p.x + (q.x - p.x) * f,
          y: p.y + (q.y - p.y) * f,
          length: leafLength(next()),
          angle: along + side * (38 + next() * 28),
          tone: Math.floor(next() * 4),
        })
      }
    }
  }
  groups.sort((p, q) => q.r - p.r)
  const tones = a.leaves ?? []
  const vein = a.leafOutline ?? a.vein
  const metal = a.metal ?? ['#ecd394', '#c09a52', '#8c6c32']
  const seed = a.fruit ?? ['#f8bd6a', '#df7d33']
  return (
    <svg className="cp-foliage" aria-hidden="true">
      <defs>
        {(a.blobs ?? []).map((color, i) => (
          <radialGradient key={color} id={`cp-foliage-${i}`} cx="0.5" cy="0.5" r="0.5" fx="0.4" fy="0.34">
            <stop offset="0" stopColor={color} stopOpacity="0.66" />
            <stop offset="0.8" stopColor={color} stopOpacity="0.42" />
            <stop offset="1" stopColor={color} stopOpacity="0.1" />
          </radialGradient>
        ))}
        <radialGradient id="cp-fruit" cx="0.36" cy="0.3" r="0.8">
          <stop offset="0" stopColor={seed[0]} />
          <stop offset="1" stopColor={seed[1]} />
        </radialGradient>
        {/* Hatched wood: fine lines cut across the wood. Branches and the trunk use it. */}
        <pattern id="cp-hatch" width="3.4" height="3.4" patternUnits="userSpaceOnUse" patternTransform="rotate(32)">
          <line x1="0" y1="0" x2="0" y2="3.4" stroke={a.hatch ?? 'transparent'} strokeWidth="0.75" />
        </pattern>
        <linearGradient id="cp-metal" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={metal[0]} />
          <stop offset="0.55" stopColor={metal[1]} />
          <stop offset="1" stopColor={metal[2]} />
        </linearGradient>
        <filter id="cp-wash" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="9" />
        </filter>
      </defs>
      {a.blobs && groups.map((g) => <circle key={g.key} data-of={g.of} cx={g.x} cy={g.y} r={g.r} fill={`url(#cp-foliage-${g.tone})`} />)}
      {!a.blobs && a.wash && (
        <g filter="url(#cp-wash)">
          {groups.map((g) => (
            <ellipse
              key={g.key}
              data-of={g.of}
              cx={g.x}
              cy={g.y}
              rx={g.r * 1.15}
              ry={g.r * 0.7}
              fill={a.wash![g.tone % a.wash!.length]}
              fillOpacity={a.washOpacity ?? 0.16}
            />
          ))}
        </g>
      )}
      {clumps.map((c) => (
        <path key={c.key} data-of={c.of} className="cp-clump" d={c.d} fill={c.fill} stroke={a.leafOutline ?? tones[0] ?? '#86ad74'} strokeOpacity={a.leafOutline ? 0.8 : 0.45} strokeWidth="1" />
      ))}
      {leaves.map((l) => (
        <g key={l.key} data-of={l.of} transform={`translate(${l.x.toFixed(1)} ${l.y.toFixed(1)}) rotate(${l.angle.toFixed(1)})`}>
          <path
            d={leafPath(l.length, a.leafWidth ?? 0.36)}
            fill={tones[l.tone % tones.length]}
            fillOpacity={a.leafOpacity ?? 0.8}
            stroke={a.leafOutline ?? 'none'}
            strokeWidth="0.8"
          />
          {vein && <line x1="1" y1="0" x2={l.length * 0.82} y2="0" stroke={vein} strokeWidth="0.55" />}
        </g>
      ))}
      {fruit.map((f) => (
        <circle
          key={f.key}
          data-of={f.of}
          className="cp-fruit-dot"
          cx={f.x}
          cy={f.y}
          r={f.r}
          fill="url(#cp-fruit)"
          stroke={a.fruitOutline ?? 'none'}
          strokeWidth="0.9"
        />
      ))}
    </svg>
  )
})

/**
 * A temporary choice at the bottom right of the canvas: the owner compares the art options
 * of the Tree mode and keeps one. Then this control goes away.
 */
function ArtPicker() {
  const art = useStore((s) => s.art)
  return (
    <div className="cp-art-pick" title="The art of the Tree mode (a trial: compare the options)">
      <span>Art</span>
      <select value={art} aria-label="Art of the Tree mode" onChange={(e) => setArt(e.target.value as Art)}>
        {ART_NAMES.map(([value, name]) => (
          <option key={value} value={value}>
            {name}
          </option>
        ))}
      </select>
      <button className="cp-icon-button" title="The art before this one" aria-label="The art before this one" onClick={() => stepArt(-1)}>
        <Icon name="chevron-left" />
      </button>
      <button className="cp-icon-button" title="The next art" aria-label="The next art" onClick={() => stepArt(1)}>
        <Icon name="chevron-right" />
      </button>
    </div>
  )
}

/** Shows the art before or after the current one in the list. */
function stepArt(step: number) {
  const at = ART_ORDER.indexOf(getState().art)
  setArt(ART_ORDER[(at + step + ART_ORDER.length) % ART_ORDER.length])
}

/** A leaf along the x axis, from its stem at (0, 0) to its tip at (length, 0). */
/** A pale oval with a scalloped edge: the outline of a cluster of leaves. */
function clumpPath(cx: number, cy: number, rx: number, ry: number, next: () => number): string {
  const n = Math.max(10, Math.round((Math.PI * (rx + ry)) / 30))
  const start = next() * ((Math.PI * 2) / n)
  const at = (t: number, k: number) => `${(cx + Math.cos(t) * rx * k).toFixed(1)} ${(cy + Math.sin(t) * ry * k).toFixed(1)}`
  const corners = Array.from({ length: n }, (_, i) => start + (i / n) * Math.PI * 2)
  let d = `M ${at(corners[0], 0.98)}`
  for (let i = 0; i < n; i++) {
    const t0 = corners[i]
    const t1 = i + 1 < n ? corners[i + 1] : corners[0] + Math.PI * 2
    d += ` Q ${at((t0 + t1) / 2, 1.1 + next() * 0.06)} ${at(t1, 0.97 + next() * 0.03)}`
  }
  return d + ' Z'
}

function leafPath(length: number, width: number): string {
  const w = length * width
  const f = (v: number) => v.toFixed(1)
  return `M 0 0 C ${f(length * 0.3)} ${f(-w)}, ${f(length * 0.75)} ${f(-w * 0.8)}, ${f(length)} 0 C ${f(length * 0.75)} ${f(w * 0.8)}, ${f(length * 0.3)} ${f(w)}, 0 0 Z`
}

function autoSize(el: HTMLTextAreaElement | null) {
  if (!el) return
  el.style.height = 'auto'
  el.style.height = `${el.scrollHeight}px`
}

function NodeEditor({ node }: { node: GoalNode }) {
  const title = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    title.current?.focus()
    title.current?.select()
  }, [])

  const leave = (e: React.FocusEvent) => {
    // A move from the title to the description stays in the edit.
    if (e.relatedTarget instanceof HTMLElement && e.currentTarget.parentElement?.contains(e.relatedTarget)) return
    stopEditing()
  }

  return (
    <>
      <textarea
        ref={(el) => {
          title.current = el
          autoSize(el)
        }}
        className="cp-title"
        rows={1}
        value={node.title}
        placeholder="Title"
        onChange={(e) => preview((d) => patchNode(d, node.id, { title: e.target.value }))}
        onBlur={leave}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' && !e.shiftKey) || e.key === 'Escape') {
            e.preventDefault()
            stopEditing()
            // Escape in a new node with no text cancels the node.
            if (e.key === 'Escape') cancelNewNode(node.id)
          } else if (e.key === 'Tab') {
            e.preventDefault()
            stopEditing()
            const id = addChild(node.id)
            if (id) reveal(id)
          }
        }}
      />
      <textarea
        ref={autoSize}
        className="cp-notes"
        rows={1}
        value={node.notes}
        placeholder="+ description"
        onChange={(e) => preview((d) => patchNode(d, node.id, { notes: e.target.value }))}
        onBlur={leave}
        onKeyDown={(e) => {
          if (e.key === 'Escape' || (e.key === 'Enter' && (e.metaKey || e.ctrlKey))) {
            e.preventDefault()
            stopEditing()
          }
        }}
      />
    </>
  )
}

// ---------------------------------------------------------------------------
// Edge and its text card
// ---------------------------------------------------------------------------

interface EdgeViewProps {
  edge: GoalEdge
  art: Art
  path: EdgePath
  selected: boolean
  danger: boolean
  zIndex: number
  arrow: ArrowheadSetting
  look: Look
  /** The number of leaves on this branch. 0: the edge is not a main branch. */
  load: number
  /** The colours at the parent end and the child end of a branch, with a space between them. */
  tones: string
  /** false: the text of the edges does not show. */
  reasons: boolean
  /** The child is an action: the branch gets thin and green at its end. */
  tip: boolean
  /** The focus view dims this edge. */
  dim: boolean
}

const EdgeView = memo(function EdgeView({ edge, art, path, selected, danger, zIndex, arrow, look, load, tones, reasons, tip, dim }: EdgeViewProps) {
  const tree = look === 'tree'
  const wood = tree && load > 0
  const palette = ART[art]
  const [toneFrom, toneTo] = tones.split(' ')
  const natural = wood ? toneFrom : tree ? palette.vine : EDGE_COLOR
  const color = danger ? DANGER : (edge.style.color ?? natural)
  // A branch with no colour of its own changes from wood to a green shoot along its length.
  const graded = wood && !danger && !edge.style.color
  const gradientId = `branch-${edge.id}`
  const width = (edge.style.width ?? 1.5) + (danger ? 1.5 : 0)
  const head = 8 + width * 1.5
  // In the Tree style the shape of the wood shows the direction: thick at the goal.
  // An arrowhead shows only on an edge that has its own arrowhead setting.
  const heads = !tree || edge.arrowhead !== undefined
  const limb = wood ? woodWidth(load) * 1.12 * palette.thickness : width
  const twig = (tip ? 4 : woodWidth(load) * 0.92) * (wood ? Math.max(0.6, palette.thickness) : 1)
  const card = edge.card
  // The line from a reason to its edge shows only when the reason is clearly away from the edge.
  // It goes to the nearest point of the edge. A short line, or a line along the edge, looks like a defect.
  let leader: { from: Point; to: Point } | null = null
  if (reasons && card) {
    const at = { x: path.anchor.x + card.dx, y: path.anchor.y + card.dy }
    let near = path.anchor
    let least = Infinity
    for (let i = 0; i <= 24; i++) {
      const p = path.pointAt(i / 24)
      const d = Math.hypot(p.x - at.x, p.y - at.y)
      if (d < least) {
        least = d
        near = p
      }
    }
    const gapX = Math.abs(near.x - at.x) - card.w / 2
    const gapY = Math.abs(near.y - at.y) - (cardHeights.get(edge.id) ?? 40) / 2
    if (gapX > 40 || gapY > 40) leader = { from: near, to: at }
  }
  return (
    <svg className={`cp-edge${dim && !danger ? ' cp-dim' : ''}`} style={{ zIndex }} data-edge={edge.id} data-parent={edge.parent} data-child={edge.child}>
      {selected ? (
        <path d={path.d} className="cp-edge-halo" style={wood ? { strokeWidth: limb + 10 } : undefined} />
      ) : (
        <path d={path.d} className="cp-edge-halo cp-edge-hover" style={wood ? { strokeWidth: limb + 8 } : undefined} />
      )}
      {leader && (
        <line
          {...lineProps(leader.from, leader.to)}
          className="cp-leader"
          stroke={color}
        />
      )}
      {wood ? (
        <>
          {graded && (
            <defs>
              <linearGradient id={gradientId} gradientUnits="userSpaceOnUse" x1={path.start.x} y1={path.start.y} x2={path.end.x} y2={path.end.y}>
                <stop offset="0" stopColor={toneFrom} />
                {tip && <stop offset="0.5" stopColor={toneFrom} />}
                <stop offset="1" stopColor={toneTo} />
              </linearGradient>
            </defs>
          )}
          <path d={branchShape(path, limb, twig)} className="cp-branch" fill={graded ? `url(#${gradientId})` : color} />
          {/* Hatched wood: fine lines cut across the wood. */}
          {palette.woodFill === 'hatch' && !danger && <path d={branchShape(path, limb, twig)} fill="url(#cp-hatch)" />}
        </>
      ) : (
        <path
          d={path.d}
          className="cp-edge-line"
          stroke={color}
          strokeWidth={width}
          strokeDasharray={edge.style.dash ? '7 6' : undefined}
        />
      )}
      {heads && (arrow === 'toGoal' || arrow === 'both') && <path d={arrowhead(path.start, path.startOut, head)} fill={color} />}
      {heads && (arrow === 'toAction' || arrow === 'both') && <path d={arrowhead(path.end, path.endOut, head)} fill={color} />}
      <path
        d={path.d}
        className="cp-edge-hit"
        data-kind="edge"
        data-id={edge.id}
        style={wood ? { strokeWidth: Math.max(14, (limb + twig) / 2 + 8) } : undefined}
      />
    </svg>
  )
})

interface CardViewProps {
  edge: GoalEdge
  mid: Point
  selected: boolean
  editing: boolean
  dim: boolean
}

const CardView = memo(function CardView({ edge, mid, selected, editing, dim }: CardViewProps) {
  const card = edge.card
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (ref.current) cardHeights.set(edge.id, ref.current.offsetHeight)
  })
  if (!card) return null
  return (
    <div
      ref={ref}
      className={`cp-card ${selected ? 'cp-card-selected' : ''}${dim ? ' cp-dim' : ''}`}
      data-kind="card"
      data-id={edge.id}
      style={{ left: mid.x + card.dx, top: mid.y + card.dy, width: card.w, borderColor: edge.style.color ?? undefined }}
    >
      {editing ? (
        <textarea
          ref={(el) => {
            autoSize(el)
            if (el && document.activeElement !== el) el.focus()
          }}
          rows={1}
          value={card.text}
          placeholder="Why does this lead to the goal?"
          onChange={(e) => preview((d) => patchEdge(d, edge.id, { card: { ...card, text: e.target.value } }))}
          onBlur={() => stopEditing()}
          onKeyDown={(e) => {
            if (e.key === 'Escape' || (e.key === 'Enter' && !e.shiftKey)) {
              e.preventDefault()
              stopEditing()
            }
          }}
        />
      ) : (
        card.text
      )}
    </div>
  )
})

// ---------------------------------------------------------------------------
// The floating toolbar above the selection
// ---------------------------------------------------------------------------

function ColorInput({ value, onPick, title }: { value: string; onPick: (color: string) => void; title: string }) {
  const ref = useRef<HTMLInputElement>(null)
  // One colour selection is one undo step, although the browser sends many values.
  useEffect(() => {
    const el = ref.current as HTMLInputElement
    const end = () => endGesture()
    el.addEventListener('change', end)
    return () => el.removeEventListener('change', end)
  }, [])
  return (
    <label className="cp-free-color" title={title}>
      <input
        ref={ref}
        type="color"
        value={value}
        aria-label={title}
        data-testid="free-color"
        onInput={(e) => {
          beginGesture()
          onPick((e.target as HTMLInputElement).value)
        }}
        onChange={() => undefined}
      />
    </label>
  )
}

// ---------------------------------------------------------------------------
// Small parts: icons and the menu that opens below a button
// ---------------------------------------------------------------------------

type IconName = 'pointer' | 'hand' | 'rotate' | 'front' | 'back' | 'trash' | 'none' | 'plus' | 'minus' | 'more' | 'dash' | 'check' | 'chevron-left' | 'chevron-right'

function Icon({ name }: { name: IconName }) {
  return (
    <svg className="cp-icon" viewBox="0 0 16 16" aria-hidden="true">
      {name === 'chevron-left' && <path d="M10 3.5 5.5 8l4.5 4.5" />}
      {name === 'pointer' && <path d="M4 2.4l8.4 5.3-3.8.9 2.1 4.1-1.6.8-2.1-4.1L4 12.2z" strokeLinejoin="round" />}
      {name === 'hand' && (
        <path
          d="M5.6 8.2V3.7a1 1 0 0 1 2 0v4M7.6 7.2V2.9a1 1 0 0 1 2 0v4.4M9.6 7.4V4.1a1 1 0 0 1 2 0v5.3c0 2.5-1.6 4.2-3.9 4.2-1.7 0-2.7-.7-3.6-2.1L2.6 8.9a1 1 0 0 1 1.6-1.2l1.4 1.5"
          strokeLinejoin="round"
        />
      )}
      {name === 'chevron-right' && <path d="M6 3.5 10.5 8 6 12.5" />}
      {name === 'rotate' && (
        // A letter T and a quarter-turn arrow: it turns the text, it does not undo.
        <>
          <path d="M2.4 3h6.4M5.6 3v7.2" />
          <path d="M8.6 13.4a4.8 4.8 0 0 0 4.8-4.8" />
          <path d="M11.6 10.4l1.8-1.9 1.8 1.9" />
        </>
      )}
      {/* Two layers. The full square is the item that moves: in front of, or behind, the other. */}
      {name === 'front' && (
        <>
          <rect x="2.5" y="2.5" width="7.5" height="7.5" rx="1.4" fill="currentColor" fillOpacity="0.22" />
          <path d="M12 6h.6a.9.9 0 0 1 .9.9v5.7a.9.9 0 0 1-.9.9H6.9a.9.9 0 0 1-.9-.9V12" />
        </>
      )}
      {name === 'back' && (
        <>
          <rect x="6" y="6" width="7.5" height="7.5" rx="1.4" fill="currentColor" fillOpacity="0.22" />
          <path d="M6 10H3.4a.9.9 0 0 1-.9-.9V3.4a.9.9 0 0 1 .9-.9h5.7a.9.9 0 0 1 .9.9V6" />
        </>
      )}
      {name === 'trash' && (
        <>
          <path d="M2.8 4.5h10.4M6.4 4.5V2.9h3.2v1.6" />
          <path d="M4.3 4.5l.6 8a1.1 1.1 0 0 0 1.1 1h4a1.1 1.1 0 0 0 1.1-1l.6-8M6.8 7.2v3.6M9.2 7.2v3.6" />
        </>
      )}
      {name === 'none' && (
        <>
          <circle cx="8" cy="8" r="5.6" />
          <path d="M4.1 11.9l7.8-7.8" />
        </>
      )}
      {name === 'plus' && <path d="M8 3.2v9.6M3.2 8h9.6" />}
      {name === 'minus' && <path d="M3.2 8h9.6" />}
      {name === 'more' && <path d="M4.5 6.5L8 10l3.5-3.5" />}
      {name === 'dash' && <path d="M1.8 8h2.6M6.7 8h2.6M11.6 8h2.6" />}
      {name === 'check' && (
        <>
          <circle cx="8" cy="8" r="6.2" />
          <path d="M5.3 8.2l1.9 1.9 3.6-3.9" />
        </>
      )}
    </svg>
  )
}

const MOD = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform) ? 'Cmd' : 'Ctrl'

/** A button that opens a small panel below it. A click out of the panel, or Escape, closes it. */
function Popover({
  label,
  title,
  align = 'left',
  role,
  children,
}: {
  label: ReactNode
  title?: string
  align?: 'left' | 'right' | 'up'
  role?: 'menu' | 'dialog'
  children: (close: () => void) => ReactNode
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const items = [...(ref.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])]
        if (items.length === 0) return
        e.preventDefault()
        e.stopPropagation()
        const at = items.indexOf(document.activeElement as HTMLElement)
        items[(at + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus()
        return
      }
      if (e.key !== 'Escape') return
      // Escape closes the panel only. It does not also clear the selection.
      e.stopPropagation()
      setOpen(false)
      ref.current?.querySelector('button')?.focus()
    }
    window.addEventListener('pointerdown', onDown, true)
    window.addEventListener('keydown', onKey, true)
    // A menu opens with the focus on its first item. The arrow keys move in the menu.
    if (role === 'menu') ref.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus()
    return () => {
      window.removeEventListener('pointerdown', onDown, true)
      window.removeEventListener('keydown', onKey, true)
    }
  }, [open, role])
  return (
    <div className="cp-pop" ref={ref}>
      <button aria-haspopup={role ?? 'dialog'} aria-expanded={open} title={title} onClick={() => setOpen(!open)}>
        {label}
      </button>
      {open && (
        <div className={`cp-pop-panel cp-pop-${align}`} role={role ?? 'dialog'} onPointerMove={role === 'menu' ? focusHovered : undefined}>
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  )
}

/** In a menu, the row under the pointer gets the focus. Thus only one row shows as active. */
function focusHovered(e: ReactPointerEvent) {
  const row = (e.target as HTMLElement).closest('[role="menuitem"]')
  if (row instanceof HTMLElement && row !== document.activeElement) row.focus({ preventScroll: true })
}

// ---------------------------------------------------------------------------
// The menu that a right-click opens
// ---------------------------------------------------------------------------

type MenuRow = { text: string; keys?: string; danger?: boolean; run: () => void } | 'line'

function ContextMenu({ at, roles, close }: { at: MenuAt; roles: Record<Id, Role>; close: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const [spot, setSpot] = useState({ left: at.x, top: at.y })
  const doc = useStore((s) => s.doc)
  const selection = useStore((s) => s.selection)

  // The menu stays fully in the canvas.
  useLayoutEffect(() => {
    const el = ref.current as HTMLDivElement
    const stage = el.parentElement as HTMLElement
    setSpot({
      left: Math.max(8, Math.min(at.x, stage.clientWidth - el.offsetWidth - 8)),
      top: Math.max(8, Math.min(at.y, stage.clientHeight - el.offsetHeight - 8)),
    })
    // From the keyboard, the first row gets the focus. From a mouse, the menu itself gets it.
    if (at.byPointer) el.focus({ preventScroll: true })
    else el.querySelector<HTMLElement>('button')?.focus()
  }, [at])

  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) close()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Tab') {
        e.preventDefault()
        e.stopPropagation()
        return close()
      }
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
      const items = [...(ref.current?.querySelectorAll<HTMLElement>('button') ?? [])]
      e.preventDefault()
      e.stopPropagation()
      const i = items.indexOf(document.activeElement as HTMLElement)
      const next = i < 0 ? (e.key === 'ArrowDown' ? 0 : items.length - 1) : (i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length
      items[next]?.focus()
    }
    window.addEventListener('pointerdown', onDown, true)
    window.addEventListener('keydown', onKey, true)
    window.addEventListener('wheel', close, true)
    return () => {
      window.removeEventListener('pointerdown', onDown, true)
      window.removeEventListener('keydown', onKey, true)
      window.removeEventListener('wheel', close, true)
    }
  }, [close])

  const nodeIds = selection.filter((id) => doc.nodes[id])
  const single = selection.length === 1 ? selection[0] : null
  const rows: MenuRow[] = []
  const order: MenuRow[] = [
    { text: 'Bring to front', keys: ']', run: () => reorder('front') },
    { text: 'Send to back', keys: '[', run: () => reorder('back') },
  ]
  if (at.kind === 'canvas') {
    rows.push({ text: 'Add a goal here', run: () => void addRoot(at.world) })
    if (Object.keys(doc.nodes).length > 0) {
      rows.push('line', { text: 'Tidy', run: tidyNow }, { text: 'Fit the tree in the window', keys: `${MOD}+0`, run: () => fitView(true) })
      rows.push({ text: 'Select all', keys: `${MOD}+A`, run: () => select([...Object.keys(doc.nodes), ...Object.keys(doc.edges)]) })
    }
  } else if (at.kind === 'node') {
    if (single) {
      rows.push({ text: 'Edit the text', keys: 'F2', run: () => startEditing({ kind: 'node', id: single }) })
      rows.push({
        text: 'Add a child',
        keys: 'Tab',
        run: () => {
          const id = addChild(single)
          if (id) reveal(id)
        },
      })
    }
    if (nodeIds.length > 0 && nodeIds.every((id) => roles[id] === 'leaf')) {
      rows.push({ text: nodeIds.every((id) => doc.nodes[id].done) ? 'Mark as not done' : 'Mark as done', keys: 'D', run: toggleDone })
    }
    rows.push({ text: 'Turn 90°', run: rotateSelection })
    rows.push({ text: 'Select the full branch', keys: `${MOD}+Shift+B`, run: selectBranch })
    if (selection.length > 1) rows.push({ text: 'Group', keys: `${MOD}+G`, run: group })
    if (selection.some((id) => (doc.nodes[id] ?? doc.edges[id])?.groupId)) rows.push({ text: 'Ungroup', keys: `${MOD}+Shift+G`, run: ungroup })
    rows.push('line', ...order, 'line')
    rows.push({ text: 'Delete', keys: 'Backspace', danger: true, run: () => removeSelection(false) })
    if (nodeIds.some((id) => roles[id] !== 'leaf')) rows.push({ text: 'Delete with the branch', keys: 'Shift+Backspace', danger: true, run: () => removeSelection(true) })
  } else {
    const edge = single ? doc.edges[single] : undefined
    if (edge) rows.push({ text: edge.card ? 'Edit the reason' : 'Add a reason', keys: 'F2', run: () => startEditing({ kind: 'card', id: edge.id }) })
    rows.push(...(edge ? (['line'] as MenuRow[]) : []), ...order, 'line', { text: 'Delete', keys: 'Backspace', danger: true, run: () => removeSelection(false) })
  }

  return (
    <div ref={ref} className="cp-pop-panel cp-menu" role="menu" tabIndex={-1} style={spot} onPointerDown={(e) => e.stopPropagation()} onContextMenu={(e) => e.preventDefault()}>
      {rows.map((row, i) =>
        row === 'line' ? (
          <hr key={i} />
        ) : (
          <button
            key={row.text}
            onPointerMove={focusHovered}
            role="menuitem"
            className={row.danger ? 'cp-delete' : undefined}
            onClick={() => {
              close()
              row.run()
            }}
          >
            {row.text}
            {row.keys && <kbd>{row.keys}</kbd>}
          </button>
        ),
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Selection toolbar: a strip at the top of the canvas
// ---------------------------------------------------------------------------

const COLOR_NAMES = ['Dark green', 'Green', 'Pale green', 'White', 'Yellow', 'Orange', 'Red', 'Pink']

function SelectionToolbar({ roles }: { roles: Record<Id, Role> }) {
  const doc = useStore((s) => s.doc)
  const selection = useStore((s) => s.selection)
  if (selection.length === 0) return null

  const nodeIds = selection.filter((id) => doc.nodes[id])
  const edgeIds = selection.filter((id) => doc.edges[id])
  if (nodeIds.length + edgeIds.length === 0) return null

  const firstNode = nodeIds.length > 0 ? doc.nodes[nodeIds[0]] : null
  const firstEdge = edgeIds.length > 0 ? doc.edges[edgeIds[0]] : null
  const onlyEdges = nodeIds.length === 0 && firstEdge !== null
  const groupIds = new Set(selection.map((id) => (doc.nodes[id] ?? doc.edges[id])?.groupId))
  const grouped = selection.some((id) => (doc.nodes[id] ?? doc.edges[id])?.groupId)
  // Items that are one group already cannot become a group again.
  const oneGroup = groupIds.size === 1 && !groupIds.has(undefined)
  const onlyActions = nodeIds.length > 0 && edgeIds.length === 0 && nodeIds.every((id) => roles[id] === 'leaf')
  const allDone = onlyActions && nodeIds.every((id) => doc.nodes[id].done)
  const isVine = (doc.settings.look ?? 'plain') === 'tree' && edgeIds.length === 1 && !mainEdges(doc).has(edgeIds[0])
  const current = firstNode?.style.fill ?? firstEdge?.style.color ?? '#2e7d5b'
  const picked = (firstNode ? firstNode.style.fill : firstEdge?.style.color)?.toLowerCase()
  const dashed = onlyEdges && edgeIds.every((id) => doc.edges[id].style.dash)

  // The name of the selection. The strip is not adjacent to the selection, thus it says what it changes.
  let what = `${selection.length} items`
  if (selection.length === 1 && firstNode) what = roles[firstNode.id] === 'leaf' ? 'Action' : roles[firstNode.id] === 'root' ? 'Root goal' : 'Goal'
  else if (selection.length === 1) what = 'Edge'
  else if (edgeIds.length === 0) what = `${nodeIds.length} nodes`
  else if (nodeIds.length === 0) what = `${edgeIds.length} edges`

  const paint = (color: string, live: boolean) => {
    if (onlyEdges) {
      if (live) preview((d) => patchItems(d, edgeIds, (e) => ({ style: { ...(e as GoalEdge).style, color } })))
      else setEdges((e) => ({ style: { ...e.style, color } }))
    } else if (live) {
      preview((d) => patchItems(d, nodeIds, (n) => ({ style: { ...(n as GoalNode).style, fill: color, stroke: undefined, textColor: undefined } })))
    } else {
      setNodeStyle({ fill: color, stroke: undefined, textColor: undefined })
    }
  }

  return (
    <div className="cp-toolbar" role="toolbar" aria-label="Selection" data-testid="selection-toolbar" onPointerDown={(e) => e.stopPropagation()}>
      <span className="cp-toolbar-what">{what}</span>
      {onlyActions && (
        // The command of a short visit comes first: before the colours.
        <button className="cp-text-button cp-done-button" title="Mark this action as done, or not done  D" aria-pressed={allDone} onClick={toggleDone}>
          <Icon name="check" /> {allDone ? 'Done' : 'Mark as done'}
        </button>
      )}
      {(nodeIds.length > 0 || onlyEdges) && (
        <>
          <span className="cp-sep" />
          <div className="cp-swatches" role="group" aria-label="Colour">
            {PRESET_COLORS.slice(0, 8).map((color, i) => (
              <button
                key={color}
                className="cp-swatch"
                style={{ background: color }}
                title={COLOR_NAMES[i]}
                aria-label={COLOR_NAMES[i]}
                aria-pressed={picked === color.toLowerCase()}
                onClick={() => paint(color, false)}
              />
            ))}
            <ColorInput value={current} title="Other colour" onPick={(color) => paint(color, true)} />
            <button
              className="cp-icon-button"
              title="Default colour"
              aria-label="Default colour"
              onClick={() => (onlyEdges ? setEdges((e) => ({ style: { ...e.style, color: undefined } })) : setNodeStyle(null))}
            >
              <Icon name="none" />
            </button>
          </div>
        </>
      )}
      {(isVine || nodeIds.length > 0) && <span className="cp-sep" />}
      {isVine && (
        <button className="cp-text-button" title="Draw this edge as the wood branch of the item" onClick={() => makeMainBranch(edgeIds[0])}>
          Main branch
        </button>
      )}
      {nodeIds.length > 0 && isVine && <span className="cp-sep" />}
      {nodeIds.length > 0 && (
        <button className="cp-icon-button" title="Turn 90°" aria-label="Turn 90°" onClick={rotateSelection}>
          <Icon name="rotate" />
        </button>
      )}
      {onlyEdges && firstEdge && (
        <>
          <span className="cp-sep" />
          <select
            value={firstEdge.kind}
            title="Edge type"
            aria-label="Edge type"
            onChange={(e) => setEdges(() => ({ kind: e.target.value as EdgeKind, bend: null }))}
          >
            <option value="curved">Curved</option>
            <option value="straight">Straight</option>
            <option value="elbow">Elbow</option>
          </select>
          <select
            value={firstEdge.arrowhead ?? doc.settings.arrowhead}
            title="Arrowhead"
            aria-label="Arrowhead"
            onChange={(e) => setEdges(() => ({ arrowhead: e.target.value as ArrowheadSetting }))}
          >
            <option value="toGoal">Arrow to goal</option>
            <option value="toAction">Arrow to action</option>
            <option value="both">Both ends</option>
            <option value="none">No arrow</option>
          </select>
          <button
            className="cp-text-button"
            aria-pressed={dashed}
            title={dashed ? 'Dashed line: on. Click for a solid line' : 'Dashed line: off. Click for a dashed line'}
            onClick={() => setEdges((e) => ({ style: { ...e.style, dash: !dashed } }))}
          >
            <Icon name="dash" /> Dash
          </button>
          {edgeIds.some((id) => doc.edges[id].bend) && (
            <button className="cp-text-button" title="Remove the bend" onClick={() => setEdges(() => ({ bend: null }))}>
              Straighten
            </button>
          )}
          {edgeIds.length === 1 && (
            <button className="cp-text-button" title="Write the reason for this edge" onClick={() => startEditing({ kind: 'card', id: edgeIds[0] })}>
              {firstEdge.card ? 'Edit the reason' : 'Add a reason'}
            </button>
          )}
        </>
      )}
      {(selection.length > 1 || grouped) && <span className="cp-sep" />}
      {selection.length > 1 && !oneGroup && (
        <button className="cp-text-button" title={`Group  ${MOD}+G`} onClick={group}>
          Group
        </button>
      )}
      {grouped && (
        <button className="cp-text-button" title={`Ungroup  ${MOD}+Shift+G`} onClick={ungroup}>
          Ungroup
        </button>
      )}
      <span className="cp-sep" />
      <button className="cp-icon-button" title="Bring to front  ]" aria-label="To front" onClick={() => reorder('front')}>
        <Icon name="front" />
      </button>
      <button className="cp-icon-button" title="Send to back  [" aria-label="To back" onClick={() => reorder('back')}>
        <Icon name="back" />
      </button>
      <button className="cp-icon-button cp-delete" title="Delete  Backspace" aria-label="Delete" onClick={() => removeSelection(false)}>
        <Icon name="trash" />
      </button>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Top bar, empty canvas, zoom controls, message
// ---------------------------------------------------------------------------

function Segmented<T extends string>({ label, value, options, onPick }: { label: string; value: T; options: [T, string][]; onPick: (value: T) => void }) {
  return (
    <div className="cp-segmented" role="group" aria-label={label}>
      <span>{label}</span>
      <div className="cp-track">
        {options.map(([option, text]) => (
          <button key={option} aria-pressed={option === value} title={`${label}: ${text}`} onClick={() => onPick(option)}>
            {text}
          </button>
        ))}
      </div>
    </div>
  )
}

const SHORTCUTS: [string, [string, string][]][] = [
  [
    'Build',
    [
      ['Double-click the canvas', 'Add a root goal'],
      ['Tab', 'Add a child to the selected node'],
      ['Enter', 'Add a sibling'],
      ['Drag the “+” of a node', 'Connect it to a different node'],
      ['Double-click an edge', 'Write its reason'],
      ['F2 or double-click', 'Edit the text'],
      ['D', 'Mark the selected action as done'],
      ['Escape in a new, empty node', 'Remove it again'],
    ],
  ],
  [
    'Arrange',
    [
      ['Arrow keys', 'Move by 1 (with Shift: by 10)'],
      ['Option and arrow keys', 'Select a near node (the focus follows)'],
      ['F', 'Turn the focus view on or off'],
      [`${MOD}+G`, 'Group (with Shift: ungroup)'],
      [`${MOD}+Shift+B`, 'Select the full branch'],
      [`${MOD}+A`, 'Select all'],
      ['] and [', 'Bring to front, send to back'],
      ['Backspace', 'Delete (with Shift: delete the branch)'],
    ],
  ],
  [
    'View',
    [
      ['V', 'Select tool: a drag moves goals, or selects an area'],
      ['H', 'Hand tool: a drag moves the view (hold Space for a moment)'],
      ['Scroll, or Space and drag', 'Move the view'],
      [`Pinch, or ${MOD} and scroll`, 'Zoom'],
      [`${MOD}+0`, 'Fit the tree in the window'],
      [`${MOD}+1`, 'Zoom to 100%'],
      ['Right-click', 'A menu of the commands for the item'],
      [`${MOD}+Z`, 'Undo (with Shift: redo)'],
      ['Escape', 'Clear the selection'],
    ],
  ],
]

function TopBar() {
  const canUndo = useStore((s) => s.past.length > 0)
  const canRedo = useStore((s) => s.future.length > 0)
  const look = useStore((s) => s.doc.settings.look ?? 'plain')
  const direction = useStore((s) => (s.doc.settings.direction === 'up' ? 'up' : 'down'))
  const reasons = useStore((s) => s.doc.settings.showReasons !== false)
  const empty = useStore((s) => Object.keys(s.doc.nodes).length === 0)
  return (
    <header className="cp-top">
      <strong>Tree of Life</strong>
      <Popover
        role="menu"
        label={
          <>
            File <Icon name="more" />
          </>
        }
      >
        {(close) => (
          <>
            <button role="menuitem" onClick={() => (close(), newTree())}>
              New empty tree
            </button>
            <button role="menuitem" onClick={() => (close(), resetExample())}>
              Load the example
            </button>
            <button role="menuitem" onClick={() => (close(), resetExample('maslow'))}>
              Load Maslow’s hierarchy of needs (large)
            </button>
            <p>Each of these replaces the tree that you see. Undo brings it back.</p>
            <p>The browser saves your tree automatically, on this computer only.</p>
          </>
        )}
      </Popover>
      <span className="cp-sep" />
      <button disabled={!canUndo} onClick={undo} title={`Undo  ${MOD}+Z`}>
        Undo
      </button>
      <button disabled={!canRedo} onClick={redo} title={`Redo  ${MOD}+Shift+Z`}>
        Redo
      </button>
      <span className="cp-sep" />
      <button className="cp-primary" onClick={() => void addRoot()} title="Add a root goal: a goal with no parent. You can also double-click the canvas.">
        <Icon name="plus" /> Goal
      </button>
      <button
        onClick={tidyNow}
        disabled={empty}
        title={look === 'tree' ? 'Arrange the graph as a tree. With two or more nodes selected: arrange only those nodes.' : 'Arrange the selected nodes, or the full graph'}
      >
        Tidy
      </button>
      <span className="cp-sep" />
      <Segmented label="Mode" value={look} options={[['plain', 'Minimal'], ['tree', 'Tree']]} onPick={setLook} />
      <button className="cp-toggle" aria-pressed={reasons} title="Show or hide the reasons: the text on the edges" onClick={() => setShowReasons(!reasons)}>
        Reasons
      </button>
      <Segmented label="Roots" value={direction} options={[['down', 'At top'], ['up', 'At bottom']]} onPick={setDirection} />
      <span className="cp-top-space" />
      <Progress />
      <Popover label="Shortcuts" align="right">
        {() => (
          <div className="cp-keys">
            {SHORTCUTS.map(([name, rows]) => (
              <section key={name}>
                <h3>{name}</h3>
                <dl>
                  {rows.map(([keys, does]) => (
                    <div key={keys}>
                      <dt>{keys}</dt>
                      <dd>{does}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            ))}
          </div>
        )}
      </Popover>
    </header>
  )
}

/** How many actions are done. This is the number that a review of the tree starts with. */
function Progress() {
  const doc = useStore((s) => s.doc)
  const counts = useMemo(() => {
    const roles = rolesOf(doc)
    const actions = Object.values(doc.nodes).filter((n) => roles[n.id] === 'leaf')
    return { all: actions.length, done: actions.filter((n) => n.done).length }
  }, [doc.nodes, doc.edges])
  // One node with no parent and no child is a goal, not an action.
  if (counts.all === 0 || Object.keys(doc.edges).length === 0) return null
  return (
    <span className={`cp-progress${counts.done === counts.all ? ' cp-progress-full' : ''}`} title={`${counts.done} of ${counts.all} actions done. Actions are the nodes with no child.`}>
      <svg viewBox="0 0 20 20" aria-hidden="true">
        {/* A ring with a pie in it: the pie is the part that is done. An open arc looks like a busy spinner. */}
        <circle className="cp-progress-ring" cx="10" cy="10" r="8.2" />
        <circle className="cp-progress-pie" cx="10" cy="10" r="3.6" pathLength="100" strokeDasharray={`${(counts.done / counts.all) * 100} 100`} />
      </svg>
      <span className="cp-progress-long">{counts.done === counts.all ? `All ${counts.all} actions done` : `${counts.done} of ${counts.all} actions done`}</span>
      <span className="cp-progress-short" aria-hidden="true" title={`${counts.done} of ${counts.all} actions done`}>
        {counts.done}/{counts.all}
      </span>
    </span>
  )
}

const ROLE_NAMES: Record<Role, string> = { root: 'root goal', middle: 'goal', leaf: 'action' }

/** Tells a screen reader which item is selected. It is not visible. */
function Announce({ roles }: { roles: Record<Id, Role> }) {
  const text = useStore((s) => {
    const ids = s.selection
    if (ids.length === 0) return ''
    if (ids.length > 1) return `${ids.length} items selected`
    const node = s.doc.nodes[ids[0]]
    if (node) return `${node.title || 'Untitled'}, ${ROLE_NAMES[roles[node.id]]}${node.done ? ', done' : ''}`
    const edge = s.doc.edges[ids[0]]
    if (!edge) return ''
    const from = s.doc.nodes[edge.child]?.title || 'Untitled'
    const to = s.doc.nodes[edge.parent]?.title || 'Untitled'
    return `Edge from ${from} to ${to}${edge.card?.text ? `. Reason: ${edge.card.text}` : ''}`
  })
  return (
    <div className="cp-sr" role="status" aria-live="polite">
      {text}
    </div>
  )
}

/** The canvas with no goals: it tells you what a root is, and how to start. */
function EmptyState() {
  const first = useRef<HTMLButtonElement>(null)
  // The first step gets the keyboard focus, so that Enter starts it. A control that has the focus keeps it.
  useEffect(() => {
    if (document.activeElement === document.body || document.activeElement === null) first.current?.focus({ preventScroll: true })
  }, [])
  return (
    <div className="cp-empty-state">
      <h2>Start with a goal that you want for its own sake</h2>
      <p>That goal is a root. Then add the more specific goals that come from it, down to actions that you can do this week. Write the reason on each edge.</p>
      <div>
        <button ref={first} className="cp-text-button cp-primary" onClick={() => void addRoot()}>
          Add your first goal
        </button>
        <button className="cp-text-button" onClick={() => resetExample()}>
          Look at the example
        </button>
      </div>
    </div>
  )
}

/** What a drag does, shown while it is in progress. */
const GESTURE_HINTS: Record<string, string> = {
  connect: 'Release on a node to connect, or on the canvas to add a child',
  'set width': 'Drag to set the width',
  scale: 'Drag to scale the box and its text  ·  Double-click a corner for the normal size',
  'bend edge': 'Drag to bend the edge',
  'move card': 'Drag the reason to a clear position',
  pan: 'Drag to move the view',
}

const FOCUS_MODES: [FocusMode, string, string][] = [
  ['path', 'Path from the root', 'All the goals above it, up to each root, and the goals below it'],
  ['up', 'Ancestors', 'The goals above it: why it is there'],
  ['down', 'Descendants', 'The goals and actions below it: how it gets done'],
  ['near', 'Nearest', 'The goals a few steps away, in each direction'],
]

/** The name of the number of each focus mode. */
const FOCUS_LEVELS: Record<FocusMode, string> = { path: 'Levels below', up: 'Levels above', down: 'Levels below', near: 'Steps away' }

/**
 * The control of the focus view, next to the zoom: the view settings are together.
 * The settings stay when nothing is selected, so that the next click uses them.
 */
function FocusControl({ focused }: { focused: Set<Id> | null }) {
  const prefs = useStore((s) => s.focus)
  const total = useStore((s) => Object.keys(s.doc.nodes).length)
  const n = prefs.levels[prefs.mode]
  const name = FOCUS_MODES.find(([m]) => m === prefs.mode)![1]
  // The numbers: 1 to 5 steps, then all.
  const stepLevels = (step: number) => {
    const at = n === 0 ? 6 : n
    const next = Math.min(6, Math.max(1, at + step))
    setFocus({ levels: { [prefs.mode]: next === 6 ? 0 : next } })
  }
  return (
    <Popover
      align="up"
      title="Focus: when you select a goal, the goals that are not related to it are dimmed  F"
      label={
        <>
          <span className={`cp-focus-dot${prefs.on ? ' cp-focus-dot-on' : ''}`} aria-hidden="true" />
          Focus{prefs.on ? '' : ': off'}
        </>
      }
    >
      {(close) => (
        <div className="cp-focus-panel">
          <label className="cp-focus-switch">
            <span>
              <strong>Focus</strong>
              <small>Dim the goals that are not related to the selected one</small>
            </span>
            <input type="checkbox" role="switch" checked={prefs.on} onChange={(e) => setFocus({ on: e.target.checked })} />
          </label>
          <div className="cp-focus-modes" role="radiogroup" aria-label="What stays clear">
            {FOCUS_MODES.map(([mode, text, help]) => (
              <button key={mode} role="radio" aria-checked={prefs.mode === mode} disabled={!prefs.on} onClick={() => setFocus({ mode })}>
                <span>{text}</span>
                <small>{help}</small>
              </button>
            ))}
          </div>
          <div className="cp-focus-levels" role="group" aria-label={FOCUS_LEVELS[prefs.mode]}>
            <span>{FOCUS_LEVELS[prefs.mode]}</span>
            <button className="cp-icon-button" aria-label="Fewer" title="Fewer" disabled={!prefs.on || n === 1} onClick={() => stepLevels(-1)}>
              <Icon name="minus" />
            </button>
            <output aria-live="polite">{n === 0 ? 'All' : n}</output>
            <button className="cp-icon-button" aria-label="More" title="More" disabled={!prefs.on || n === 0} onClick={() => stepLevels(1)}>
              <Icon name="plus" />
            </button>
          </div>
          <div className="cp-focus-foot">
            <span>{focused ? `${focused.size} of ${total} goals in focus` : prefs.on ? 'Select a goal to focus on it' : `${name} is off`}</span>
            <button className="cp-text-button" disabled={!focused} onClick={() => (close(), focused && fitView(true, focused))}>
              Show in the window
            </button>
          </div>
        </div>
      )}
    </Popover>
  )
}

function StatusBar({ mode, focused }: { mode: string; focused: Set<Id> | null }) {
  const zoom = useStore((s) => s.view.k)
  const tool = useStore((s) => s.tool)
  const nodes = useStore((s) => Object.keys(s.doc.nodes).length)
  const turnedNow = useStore((s) => (mode === 'rotate' && s.selection.length > 0 ? (s.doc.nodes[s.selection[0]]?.rotation ?? 0) : null))
  const first = useStore((s) => s.selection.length === 1 && Object.keys(s.doc.nodes).length === 1 && Object.keys(s.doc.edges).length === 0)
  // Far away the reasons hide (see .cp-far). The note tells you why they do not show.
  const farReasons = useStore((s) => s.view.k < 0.5 && s.doc.settings.showReasons !== false && Object.values(s.doc.edges).some((e) => e.card?.text))
  // One node is selected: its handles are new to most people, so the bar names them.
  const soloNode = useStore((s) => s.selection.length === 1 && !!s.doc.nodes[s.selection[0]] && !s.editing && s.view.k >= 0.5)
  const idle = tool === 'hand'
    ? 'Hand: drag to move the view  ·  Click a goal to select it  ·  V: Select'
    : first
    ? 'Press Tab to add a more specific goal to this one'
    : farReasons
      ? 'The reasons show when you zoom in'
      : soloNode
        ? 'Drag a corner to scale  ·  Drag the round handle to turn  ·  Drag a side to set the width'
        : undefined
  const hint = turnedNow !== null ? `${turnedNow}°  ·  Shift: steps of 15°` : (GESTURE_HINTS[mode] ?? (mode === 'idle' ? idle : undefined))
  const zoomBy = (factor: number) => {
    const el = document.querySelector<HTMLElement>('[data-testid="canvas"]')
    if (el) zoomAt({ x: el.clientWidth / 2, y: el.clientHeight / 2 }, factor, true)
  }
  return (
    <>
      <div className="cp-status" data-testid="status" data-mode={mode}>
        <div className="cp-tools" role="radiogroup" aria-label="Pointer tool">
          <button role="radio" aria-checked={tool === 'select'} className="cp-icon-button" title="Select  V: a drag moves goals, or selects an area" aria-label="Select tool" onClick={() => setTool('select')}>
            <Icon name="pointer" />
          </button>
          <button role="radio" aria-checked={tool === 'hand'} className="cp-icon-button" title="Hand  H: a drag moves the view. A click selects." aria-label="Hand tool" onClick={() => setTool('hand')}>
            <Icon name="hand" />
          </button>
        </div>
        <span className="cp-sep" />
        <button className="cp-icon-button" title="Zoom out" aria-label="Zoom out" onClick={() => zoomBy(1 / 1.3)}>
          <Icon name="minus" />
        </button>
        <button className="cp-zoom" title={`Zoom to 100%  ${MOD}+1`} aria-label={`Zoom ${Math.round(zoom * 100)}%. Zoom to 100%`} onClick={() => {
            const el = document.querySelector<HTMLElement>('[data-testid="canvas"]')
            if (el) zoomToActual({ x: el.clientWidth / 2, y: el.clientHeight / 2 })
          }}>
          {Math.round(zoom * 100)}%
        </button>
        <button className="cp-icon-button" title="Zoom in" aria-label="Zoom in" onClick={() => zoomBy(1.3)}>
          <Icon name="plus" />
        </button>
        <span className="cp-sep" />
        <button className="cp-text-button" title={`Fit the tree in the window  ${MOD}+0`} disabled={nodes === 0} onClick={() => fitView(true)}>
          Fit
        </button>
        <span className="cp-sep" />
        <FocusControl focused={focused} />
      </div>
      {hint && (
        <div className="cp-gesture-hint" role="status">
          {hint}
        </div>
      )}
    </>
  )
}

function ToastView() {
  const toast = useStore((s) => s.toast)
  if (!toast) return null
  return (
    <div className={`cp-toast cp-toast-${toast.tone}`} role="status" data-testid="toast">
      {toast.text}
      {toast.undo && (
        <button
          onClick={() => {
            undo()
            useStore.setState({ toast: null })
          }}
        >
          Undo
        </button>
      )}
    </div>
  )
}

export default function CustomProto() {
  useEffect(() => {
    // For tests and for the browser console.
    ;(window as unknown as { tol?: unknown }).tol = {
      state: getState,
      connect,
      addChild,
      undo,
      redo,
      setDoc: (doc: GoalDocument) => commit(() => doc),
      setView: (view: View) => useStore.setState({ view }),
    }
  }, [])
  return (
    <div className="cp">
      <TopBar />
      <Canvas />
      <ToastView />
    </div>
  )
}
