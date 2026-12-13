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
  return edgeList(g)
    .filter((e) => e.parent === id)
    .map((e) => e.child)
}

export function parentsOf(g: Graph, id: Id): Id[] {
  return edgeList(g)
    .filter((e) => e.child === id)
    .map((e) => e.parent)
}

export function findEdge(g: Graph, parent: Id, child: Id): GoalEdge | undefined {
  return edgeList(g).find((e) => e.parent === parent && e.child === child)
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
  for (const e of edgeList(g)) {
    const list = outgoing.get(e.parent)
    if (list) list.push(e)
    else outgoing.set(e.parent, [e])
  }
  while (queue.length > 0) {
    const current = queue.shift() as Id
    if (current === parent) {
      const nodes: Id[] = [parent]
      const edges: Id[] = []
      let at = parent
      while (at !== child) {
        const edge = cameFrom.get(at) as GoalEdge
        edges.unshift(edge.id)
        nodes.unshift(edge.parent)
        at = edge.parent
      }
      return { nodes, edges }
    }
    for (const e of outgoing.get(current) ?? []) {
      if (seen.has(e.child)) continue
      seen.add(e.child)
      cameFrom.set(e.child, e)
      queue.push(e.child)
    }
  }
  return null
}

export function hasCycle(g: Graph): boolean {
  const state = new Map<Id, 1 | 2>()
  const visit = (id: Id): boolean => {
    if (state.get(id) === 1) return true
    if (state.get(id) === 2) return false
    state.set(id, 1)
    for (const c of childrenOf(g, id)) if (visit(c)) return true
    state.set(id, 2)
    return false
  }
  return Object.keys(g.nodes).some((id) => visit(id))
}

export function roots(g: Graph): Id[] {
  const withParent = new Set(edgeList(g).map((e) => e.child))
  return Object.keys(g.nodes).filter((id) => !withParent.has(id))
}

export function leaves(g: Graph): Id[] {
  const withChild = new Set(edgeList(g).map((e) => e.parent))
  return Object.keys(g.nodes).filter((id) => !withChild.has(id))
}

function reach(g: Graph, start: Id, next: (id: Id) => Id[]): Id[] {
  const seen = new Set<Id>()
  const stack = [...next(start)]
  while (stack.length > 0) {
    const id = stack.pop() as Id
    if (seen.has(id)) continue
    seen.add(id)
    stack.push(...next(id))
  }
  return [...seen]
}

/** All items below a node. */
export function descendants(g: Graph, id: Id): Id[] {
  return reach(g, id, (n) => childrenOf(g, n))
}

/** All items above a node. */
export function ancestors(g: Graph, id: Id): Id[] {
  return reach(g, id, (n) => parentsOf(g, n))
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
  for (const e of edgeList(g)) {
    const current = chosen.get(e.child)
    if (!current || (e.main && !current.main)) chosen.set(e.child, e)
  }
  return new Set([...chosen.values()].map((e) => e.id))
}

/**
 * The number of leaves that each node carries on its main branches. A node with no
 * main branch below it counts as 1. A branch is thicker when it carries more leaves.
 */
export function leafLoads(g: Graph, main: Set<Id> = mainEdges(g)): Record<Id, number> {
  const below = new Map<Id, Id[]>()
  for (const e of edgeList(g)) {
    if (!main.has(e.id)) continue
    const list = below.get(e.parent)
    if (list) list.push(e.child)
    else below.set(e.parent, [e.child])
  }
  const loads: Record<Id, number> = {}
  const visit = (id: Id): number => {
    if (loads[id] !== undefined) return loads[id]
    const children = below.get(id) ?? []
    loads[id] = children.length === 0 ? 1 : children.reduce((sum, c) => sum + visit(c), 0)
    return loads[id]
  }
  for (const id of Object.keys(g.nodes)) visit(id)
  return loads
}

export type Role = 'root' | 'middle' | 'leaf'

/** A node with no parent is a root. A node with a parent and no child is a leaf. */
export function roleOf(g: Graph, id: Id): Role {
  if (parentsOf(g, id).length === 0) return 'root'
  if (childrenOf(g, id).length === 0) return 'leaf'
  return 'middle'
}

export function rolesOf(g: Graph): Record<Id, Role> {
  const withParent = new Set<Id>()
  const withChild = new Set<Id>()
  for (const e of edgeList(g)) {
    withParent.add(e.child)
    withChild.add(e.parent)
  }
  const out: Record<Id, Role> = {}
  for (const id of Object.keys(g.nodes)) {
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
  for (const e of edgeList(g)) {
    if (!g.nodes[e.parent] || !g.nodes[e.child]) continue
    ;(parents.get(e.child) ?? parents.set(e.child, []).get(e.child)!).push(e)
    ;(children.get(e.parent) ?? children.set(e.parent, []).get(e.parent)!).push(e)
  }
  const limit = levels > 0 ? levels : Infinity
  // A search by levels. It keeps the edges that it walks.
  const walk = (starts: Id[], next: (id: Id) => [GoalEdge, Id][], steps: number) => {
    const nodes = new Set(starts)
    const edges = new Set<Id>()
    let ring = starts
    for (let step = 0; step < steps && ring.length > 0; step++) {
      const out: Id[] = []
      for (const id of ring) {
        for (const [edge, other] of next(id)) {
          edges.add(edge.id)
          if (!nodes.has(other)) nodes.add(other), out.push(other)
        }
      }
      ring = out
    }
    return { nodes, edges }
  }
  const upward = (id: Id): [GoalEdge, Id][] => (parents.get(id) ?? []).map((e) => [e, e.parent])
  const downward = (id: Id): [GoalEdge, Id][] => (children.get(id) ?? []).map((e) => [e, e.child])
  const starts = from.up === from.down ? [from.up] : [from.up, from.down]
  if (mode === 'near') {
    const found = walk(starts, (id) => [...upward(id), ...downward(id)], limit)
    // Near is a neighbourhood: each edge between two goals in it stays clear.
    const edges = new Set(edgeList(g).filter((e) => found.nodes.has(e.parent) && found.nodes.has(e.child)).map((e) => e.id))
    return { nodes: found.nodes, edges }
  }
  const above = mode === 'down' ? { nodes: new Set([from.up]), edges: new Set<Id>() } : walk([from.up], upward, mode === 'path' ? Infinity : limit)
  const below = mode === 'up' ? { nodes: new Set([from.down]), edges: new Set<Id>() } : walk([from.down], downward, limit)
  const nodes = new Set([...above.nodes, ...below.nodes])
  const edges = new Set([...above.edges, ...below.edges])
  if (from.edge) edges.add(from.edge)
  return { nodes, edges }
}

/**
 * The level of each item: a root is level 1. An item with more parents gets the level below
 * its lowest parent, so that it is always below each of its parents (the longest path).
 */
export function levelsOf(g: Graph): Record<Id, number> {
  const parents = new Map<Id, Id[]>()
  for (const e of edgeList(g)) if (g.nodes[e.parent] && g.nodes[e.child]) (parents.get(e.child) ?? parents.set(e.child, []).get(e.child)!).push(e.parent)
  const out: Record<Id, number> = {}
  const visit = (id: Id, path: Set<Id>): number => {
    if (out[id]) return out[id]
    // A cycle cannot be made in the editor. This guard keeps a damaged file from a loop.
    if (path.has(id)) return 1
    path.add(id)
    const above = (parents.get(id) ?? []).map((p) => visit(p, path))
    path.delete(id)
    return (out[id] = above.length ? Math.max(...above) + 1 : 1)
  }
  for (const id of Object.keys(g.nodes)) visit(id, new Set())
  return out
}
