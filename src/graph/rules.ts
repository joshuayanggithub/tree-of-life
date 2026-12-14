// The rules of the goal graph: parents, children, cycles, roots, leaves, roles.

import type { GoalDocument, Id } from './model'

/** The minimum data of an edge that the rules use. */
export interface EdgeLike {
  id: Id
  parent: Id
  child: Id
  main?: boolean
}

/** The minimum data of a graph. A full document agrees with this type. */
export interface Graph {
  nodes: Record<Id, unknown>
  edges: Record<Id, EdgeLike>
}

type GoalEdge = EdgeLike

export function edgeList(g: Graph): GoalEdge[] {
  return Object.values(g.edges)
}

export function childrenOf(g: Graph, id: Id): Id[] {
  const out: Id[] = []
  for (const key in g.edges) {
    const e = g.edges[key]
    if (e.parent === id) out.push(e.child)
  }
  return out
}

export function parentsOf(g: Graph, id: Id): Id[] {
  const out: Id[] = []
  for (const key in g.edges) {
    const e = g.edges[key]
    if (e.child === id) out.push(e.parent)
  }
  return out
}

export function findEdge(g: Graph, parent: Id, child: Id): GoalEdge | undefined {
  for (const key in g.edges) {
    const e = g.edges[key]
    if (e.parent === parent && e.child === child) return e
  }
  return undefined
}

export interface CyclePath {
  /** The nodes of the loop, from the new child down to the new parent. */
  nodes: Id[]
  /** The existing edges between those nodes. */
  edges: Id[]
}

/**
 * Tells you if a new edge parent → child makes a loop.
 * Returns the path of the loop, or null if the edge is permitted.
 * An edge is a loop if the parent is the child, or if the parent is below the child.
 */
export function wouldCreateCycle(g: Graph, parent: Id, child: Id): CyclePath | null {
  if (parent === child) return { nodes: [parent], edges: [] }
  // Search from the child down. If we get to the parent, the new edge closes a loop.
  const cameFrom = new Map<Id, GoalEdge>()
  const seen = new Set<Id>([child])
  const queue: Id[] = [child]
  const outgoing = new Map<Id, GoalEdge[]>()
  for (const key in g.edges) {
    const e = g.edges[key]
    const list = outgoing.get(e.parent)
    if (list) list.push(e)
    else outgoing.set(e.parent, [e])
  }
  for (let head = 0; head < queue.length; head++) {
    const current = queue[head]
    if (current === parent) {
      const nodes: Id[] = [parent]
      const edges: Id[] = []
      let at = parent
      while (at !== child) {
        const edge = cameFrom.get(at) as GoalEdge
        edges.push(edge.id)
        nodes.push(edge.parent)
        at = edge.parent
      }
      nodes.reverse()
      edges.reverse()
      return { nodes, edges }
    }
    const nextEdges = outgoing.get(current)
    if (!nextEdges) continue
    for (let i = 0; i < nextEdges.length; i++) {
      const e = nextEdges[i]
      if (seen.has(e.child)) continue
      seen.add(e.child)
      cameFrom.set(e.child, e)
      queue.push(e.child)
    }
  }
  return null
}

export function hasCycle(g: Graph): boolean {
  const outgoing = new Map<Id, Id[]>()
  for (const key in g.edges) {
    const e = g.edges[key]
    const list = outgoing.get(e.parent)
    if (list) list.push(e.child)
    else outgoing.set(e.parent, [e.child])
  }
  const state = new Map<Id, 1 | 2>()
  const visit = (id: Id): boolean => {
    const st = state.get(id)
    if (st === 1) return true
    if (st === 2) return false
    state.set(id, 1)
    const kids = outgoing.get(id)
    if (kids) {
      for (let i = 0; i < kids.length; i++) if (visit(kids[i])) return true
    }
    state.set(id, 2)
    return false
  }
  for (const id in g.nodes) if (visit(id)) return true
  return false
}

export function roots(g: Graph): Id[] {
  const withParent = new Set<Id>()
  for (const key in g.edges) withParent.add(g.edges[key].child)
  const out: Id[] = []
  for (const id in g.nodes) if (!withParent.has(id)) out.push(id)
  return out
}

export function leaves(g: Graph): Id[] {
  const withChild = new Set<Id>()
  for (const key in g.edges) withChild.add(g.edges[key].parent)
  const out: Id[] = []
  for (const id in g.nodes) if (!withChild.has(id)) out.push(id)
  return out
}

function reachMap(adj: Map<Id, Id[]>, start: Id): Id[] {
  const initial = adj.get(start)
  if (!initial || initial.length === 0) return []
  const seen = new Set<Id>()
  const stack = [...initial]
  while (stack.length > 0) {
    const id = stack.pop() as Id
    if (seen.has(id)) continue
    seen.add(id)
    const more = adj.get(id)
    if (more) for (let i = 0; i < more.length; i++) stack.push(more[i])
  }
  return [...seen]
}

/** All items below a node. */
export function descendants(g: Graph, id: Id): Id[] {
  const outgoing = new Map<Id, Id[]>()
  for (const key in g.edges) {
    const e = g.edges[key]
    const list = outgoing.get(e.parent)
    if (list) list.push(e.child)
    else outgoing.set(e.parent, [e.child])
  }
  return reachMap(outgoing, id)
}

/** All items above a node. */
export function ancestors(g: Graph, id: Id): Id[] {
  const incoming = new Map<Id, Id[]>()
  for (const key in g.edges) {
    const e = g.edges[key]
    const list = incoming.get(e.child)
    if (list) list.push(e.parent)
    else incoming.set(e.child, [e.parent])
  }
  return reachMap(incoming, id)
}

/** A node and all items below it. */
export function branchOf(g: Graph, id: Id): Id[] {
  return [id, ...descendants(g, id)]
}

/**
 * The main branch of each item that has a parent: the edge with `main`, or its first edge.
 * These edges make a set of trees with no item that has two parents. The Tree style draws
 * them as wood. Each other edge is a vine.
 */
export function mainEdges(g: Graph): Set<Id> {
  const chosen = new Map<Id, EdgeLike>()
  for (const key in g.edges) {
    const e = g.edges[key]
    const current = chosen.get(e.child)
    if (!current || (e.main && !current.main)) chosen.set(e.child, e)
  }
  const out = new Set<Id>()
  for (const e of chosen.values()) out.add(e.id)
  return out
}

/**
 * The number of leaves that each node carries on its main branches. A node with no
 * main branch below it counts as 1. A branch is thicker when it carries more leaves.
 */
export function leafLoads(g: Graph, main: Set<Id> = mainEdges(g)): Record<Id, number> {
  const below = new Map<Id, Id[]>()
  for (const key in g.edges) {
    const e = g.edges[key]
    if (!main.has(e.id)) continue
    const list = below.get(e.parent)
    if (list) list.push(e.child)
    else below.set(e.parent, [e.child])
  }
  const loads: Record<Id, number> = {}
  const visit = (id: Id): number => {
    const known = loads[id]
    if (known !== undefined) return known
    const children = below.get(id)
    if (!children || children.length === 0) return (loads[id] = 1)
    let sum = 0
    for (let i = 0; i < children.length; i++) sum += visit(children[i])
    return (loads[id] = sum)
  }
  for (const id in g.nodes) visit(id)
  return loads
}

export type Role = 'root' | 'middle' | 'leaf'

/** A node with no parent is a root. A node with a parent and no child is a leaf. */
export function roleOf(g: Graph, id: Id): Role {
  let hasParent = false
  let hasChild = false
  for (const key in g.edges) {
    const e = g.edges[key]
    if (e.child === id) hasParent = true
    if (e.parent === id) hasChild = true
    if (hasParent && hasChild) return 'middle'
  }
  if (!hasParent) return 'root'
  return hasChild ? 'middle' : 'leaf'
}

export function rolesOf(g: Graph): Record<Id, Role> {
  const withParent = new Set<Id>()
  const withChild = new Set<Id>()
  for (const key in g.edges) {
    const e = g.edges[key]
    withParent.add(e.child)
    withChild.add(e.parent)
  }
  const out: Record<Id, Role> = {}
  for (const id in g.nodes) {
    out[id] = !withParent.has(id) ? 'root' : withChild.has(id) ? 'middle' : 'leaf'
  }
  return out
}

/** Problems in a document. An empty list means that the document is correct. */
export function problemsOf(doc: GoalDocument): string[] {
  const problems: string[] = []
  for (const e of edgeList(doc)) {
    if (!doc.nodes[e.parent]) problems.push(`Edge ${e.id} has no parent node ${e.parent}`)
    if (!doc.nodes[e.child]) problems.push(`Edge ${e.id} has no child node ${e.child}`)
  }
  for (const n of Object.values(doc.nodes)) {
    if (![n.x, n.y, n.w, n.h].every(Number.isFinite)) problems.push(`Node ${n.id} has an invalid position or size`)
  }
  if (problems.length === 0 && hasCycle(doc)) problems.push('The graph has a loop')
  return problems
}

/** How the focus view chooses the goals that stay clear when one item is selected. */
export type FocusMode = 'path' | 'up' | 'down' | 'near'

/** The goals and the edges that stay clear. All the others are dimmed. */
export interface FocusSet {
  nodes: Set<Id>
  edges: Set<Id>
}

/**
 * The focus of a selected node, or of a selected edge (from its parent up, from its child down).
 * `levels` is the number of steps; 0 means all.
 * - path: all ancestors to each root, and the descendants to `levels` steps.
 * - up: the ancestors to `levels` steps.
 * - down: the descendants to `levels` steps.
 * - near: all items to `levels` steps, in each direction.
 * An edge stays clear only if it is on a chain through the focus: an edge from an ancestor
 * directly to a descendant skips the focus, and it is dimmed.
 */
export function focusOf(g: Graph, from: { up: Id; down: Id; edge?: Id }, mode: FocusMode, levels: number): FocusSet {
  const parents = new Map<Id, GoalEdge[]>()
  const children = new Map<Id, GoalEdge[]>()
  for (const key in g.edges) {
    const e = g.edges[key]
    if (!g.nodes[e.parent] || !g.nodes[e.child]) continue
    let pList = parents.get(e.child)
    if (!pList) parents.set(e.child, (pList = []))
    pList.push(e)
    let cList = children.get(e.parent)
    if (!cList) children.set(e.parent, (cList = []))
    cList.push(e)
  }
  const limit = levels > 0 ? levels : Infinity
  const starts = from.up === from.down ? [from.up] : [from.up, from.down]
  if (mode === 'near') {
    const nodes = new Set(starts)
    let ring = starts
    for (let step = 0; step < limit && ring.length > 0; step++) {
      const out: Id[] = []
      for (let i = 0; i < ring.length; i++) {
        const id = ring[i]
        const pList = parents.get(id)
        if (pList) {
          for (let j = 0; j < pList.length; j++) {
            const other = pList[j].parent
            if (!nodes.has(other)) {
              nodes.add(other)
              out.push(other)
            }
          }
        }
        const cList = children.get(id)
        if (cList) {
          for (let j = 0; j < cList.length; j++) {
            const other = cList[j].child
            if (!nodes.has(other)) {
              nodes.add(other)
              out.push(other)
            }
          }
        }
      }
      ring = out
    }
    // Near is a neighbourhood: each edge between two goals in it stays clear.
    const edges = new Set<Id>()
    for (const key in g.edges) {
      const e = g.edges[key]
      if (nodes.has(e.parent) && nodes.has(e.child)) edges.add(e.id)
    }
    return { nodes, edges }
  }
  // A search by levels. It keeps the edges that it walks.
  const walkDir = (start: Id, adj: Map<Id, GoalEdge[]>, up: boolean, steps: number, nodes: Set<Id>, edges: Set<Id>) => {
    const visited = new Set<Id>([start])
    nodes.add(start)
    let ring: Id[] = [start]
    for (let step = 0; step < steps && ring.length > 0; step++) {
      const out: Id[] = []
      for (let i = 0; i < ring.length; i++) {
        const list = adj.get(ring[i])
        if (!list) continue
        for (let j = 0; j < list.length; j++) {
          const e = list[j]
          const other = up ? e.parent : e.child
          edges.add(e.id)
          if (!visited.has(other)) {
            visited.add(other)
            nodes.add(other)
            out.push(other)
          }
        }
      }
      ring = out
    }
  }
  const nodes = new Set<Id>([from.up, from.down])
  const edges = new Set<Id>()
  if (mode !== 'down') walkDir(from.up, parents, true, mode === 'path' ? Infinity : limit, nodes, edges)
  if (mode !== 'up') walkDir(from.down, children, false, limit, nodes, edges)
  if (from.edge) edges.add(from.edge)
  return { nodes, edges }
}

/**
 * The level of each item: a root is level 1. An item with more parents gets the level below
 * its lowest parent, so that it is always below each of its parents (the longest path).
 */
export function levelsOf(g: Graph): Record<Id, number> {
  const parents = new Map<Id, Id[]>()
  for (const key in g.edges) {
    const e = g.edges[key]
    if (!g.nodes[e.parent] || !g.nodes[e.child]) continue
    let list = parents.get(e.child)
    if (!list) parents.set(e.child, (list = []))
    list.push(e.parent)
  }
  const out: Record<Id, number> = {}
  const path = new Set<Id>()
  const visit = (id: Id): number => {
    const known = out[id]
    if (known) return known
    // A cycle cannot be made in the editor. This guard keeps a damaged file from a loop.
    if (path.has(id)) return 1
    path.add(id)
    const pList = parents.get(id)
    let maxParent = 0
    if (pList) {
      for (let i = 0; i < pList.length; i++) {
        const lv = visit(pList[i])
        if (lv > maxParent) maxParent = lv
      }
    }
    path.delete(id)
    return (out[id] = maxParent + 1)
  }
  for (const id in g.nodes) visit(id)
  return out
}
