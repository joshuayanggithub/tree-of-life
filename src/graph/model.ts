// Data types of a Tree of Life document. No UI code in this folder.

export type Id = string

export interface Point {
  x: number
  y: number
}

export interface Box {
  x: number
  y: number
  w: number
  h: number
  /** Degrees, clockwise, around the centre of the box. No value: 0. */
  rotation?: number
}

export interface NodeStyle {
  fill?: string
  stroke?: string
  textColor?: string
}

export interface GoalNode extends Box {
  id: Id
  title: string
  notes: string
  /** A value here has priority over the default style of the role. */
  style: NodeStyle
  /** An action that you completed. In the Tree style, the leaf becomes a fruit. */
  done?: boolean
  /**
   * The size of the text and of the space around it, as a part of the default size.
   * A drag on a corner of the box changes it, and the box changes with it. No value: 1.
   */
  scale?: number
  /**
   * Old data only. Before 2026-12-13 only the text of a node turned, by this angle, in a level
   * box. The store changes such a node into a turned box (`rotation`) when it loads a tree.
   */
  textRotation?: number
  /** Old data only: the width of the turned text of `textRotation`. */
  textW?: number
  z: number
  groupId?: Id
}

export type ArrowheadSetting = 'toGoal' | 'toAction' | 'both' | 'none'
export type EdgeKind = 'curved' | 'straight' | 'elbow'

/**
 * The bend of an edge, relative to the line between the two node centres.
 * `along` is the fraction of that line (0 = parent, 1 = child).
 * `perp` is the distance to the side, as a fraction of the line length.
 * Thus the shape scales and turns with the edge when a node moves.
 */
export interface Bend {
  along: number
  perp: number
  /** True if the layout made this bend to keep the edge off a node. The next layout can change it. */
  auto?: boolean
}

/** A fixed attachment point, as fractions of the node box (0..1). */
export interface Pin {
  u: number
  v: number
}

export interface EdgeCard {
  text: string
  /** Offset from the middle point of the edge curve. */
  dx: number
  dy: number
  w: number
}

export interface EdgeStyle {
  color?: string
  width?: number
  dash?: boolean
}

/** An edge always goes from the parent goal to the child item. */
export interface GoalEdge {
  id: Id
  parent: Id
  child: Id
  kind: EdgeKind
  bend: Bend | null
  parentPin?: Pin
  childPin?: Pin
  /**
   * An item with many parents has one main branch. The other edges show as vines.
   * No edge with this value: the first edge of the item is the main branch.
   */
  main?: boolean
  /** No value: the document default applies. */
  arrowhead?: ArrowheadSetting
  card: EdgeCard | null
  style: EdgeStyle
  z: number
  groupId?: Id
}

export interface TextBlock extends Box {
  id: Id
  text: string
  /** The node that this block is attached to, with the offset from that node. */
  owner?: Id
  ownerOffset?: Point
  z: number
  groupId?: Id
}

export interface Shape extends Box {
  id: Id
  kind: 'rect' | 'ellipse' | 'line'
  style: NodeStyle
  z: number
  groupId?: Id
}

export interface Group {
  id: Id
}

export type Look = 'plain' | 'tree'

export interface Settings {
  /** 'down': roots at the top. 'up': roots at the bottom, as a tree that grows. */
  direction: 'down' | 'up' | 'right'
  arrowhead: ArrowheadSetting
  /** The drawing style. No value: 'plain'. */
  look?: Look
  /** false: the text of the edges (the reasons) does not show. No value: true. */
  showReasons?: boolean
}

export const SCHEMA_VERSION = 1

export interface GoalDocument {
  schemaVersion: number
  nodes: Record<Id, GoalNode>
  edges: Record<Id, GoalEdge>
  textBlocks: Record<Id, TextBlock>
  shapes: Record<Id, Shape>
  groups: Record<Id, Group>
  settings: Settings
}

export const NODE_WIDTH = 220
export const NODE_HEIGHT = 64

export function emptyDocument(): GoalDocument {
  return {
    schemaVersion: SCHEMA_VERSION,
    nodes: {},
    edges: {},
    textBlocks: {},
    shapes: {},
    groups: {},
    settings: { direction: 'down', arrowhead: 'toGoal' },
  }
}

let counter = 0
export function newId(prefix: string): Id {
  counter += 1
  const random = Math.random().toString(36).slice(2, 8)
  return `${prefix}-${Date.now().toString(36)}${counter.toString(36)}${random}`
}
