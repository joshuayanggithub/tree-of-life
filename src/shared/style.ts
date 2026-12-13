// Default styles. The two prototypes use the same values, so that the comparison is fair.

import type { Look } from '../graph/model'
import type { Role } from '../graph/rules'
import { artRoles } from './arts'
import type { Art } from './arts'

export interface ResolvedNodeStyle {
  fill: string
  stroke: string
  text: string
}

/**
 * The Minimal mode: one ink colour on a blank canvas. A root is filled, a middle node
 * has a dark outline, and an action has a light outline.
 */
export const INK = '#1b1b19'

export const ROLE_STYLE: Record<Role, ResolvedNodeStyle> = {
  root: { fill: 'transparent', stroke: 'transparent', text: INK },
  middle: { fill: 'transparent', stroke: 'transparent', text: INK },
  leaf: { fill: 'transparent', stroke: 'transparent', text: INK },
}

// The Tree mode and its art options are in arts.ts.
export { ART, ART_NAMES, ART_ORDER, artRoles, artStage, branchTones } from './arts'
export type { Art, ArtSpec } from './arts'

export const EDGE_COLOR = '#5c5c57'
export const DANGER = '#d92d20'
export const ACCENT = '#2f6fed'

export const PRESET_COLORS = [
  '#1f4d3a', '#2e7d5b', '#e4efe2', '#ffffff', '#f6d98b', '#e9a23b',
  '#d9603b', '#b83280', '#6b46c1', '#2f6fed', '#0e7490', '#374151',
]

function channels(hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) return null
  const n = parseInt(m[1], 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function luminance(rgb: [number, number, number]): number {
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** Black or white text, the one that is easier to read on the given fill colour. */
export function readableText(hex: string): string {
  const rgb = channels(hex)
  if (!rgb) return '#16261d'
  return luminance(rgb) > 0.45 ? '#16261d' : '#ffffff'
}

/**
 * A text colour from a node colour, for the Minimal mode, where a node is only text.
 * A light colour is made darker, so that the text is easy to read on the blank canvas.
 */
export function inkFrom(hex: string): string {
  const rgb = channels(hex)
  if (!rgb) return INK
  if (luminance(rgb) <= 0.18) return hex
  const ink = channels(INK) as [number, number, number]
  const mixed = rgb.map((v, i) => Math.round(v * 0.4 + ink[i] * 0.6))
  return `#${mixed.map((v) => v.toString(16).padStart(2, '0')).join('')}`
}

export function resolveNodeStyle(
  role: Role,
  style: { fill?: string; stroke?: string; textColor?: string },
  look: Look = 'plain',
  done = false,
  art: Art = 'classic',
): ResolvedNodeStyle {
  // The Minimal mode has no boxes. The colour of a node shows as the colour of its text.
  if (look === 'plain') {
    return { fill: 'transparent', stroke: 'transparent', text: style.textColor ?? (style.fill ? inkFrom(style.fill) : INK) }
  }
  // A colour that you set has priority over the style of the role.
  const palette = artRoles(art)
  const base = look === 'tree' ? (done && role === 'leaf' ? palette.fruit : palette.roles[role]) : ROLE_STYLE[role]
  const fill = style.fill ?? base.fill
  return {
    fill,
    stroke: style.stroke ?? (style.fill ? style.fill : base.stroke),
    text: style.textColor ?? (style.fill ? readableText(fill) : base.text),
  }
}
