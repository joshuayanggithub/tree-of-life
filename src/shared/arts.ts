// The art options of the Tree mode. Each option is one record of data: the canvas, the
// labels, the type, the wood, the leaves and the fruit. The canvas code and the style sheet
// read these records, so a new option needs no new code.
//
// The owner chose these five from a trial of 22 (2026-12-13). Classic is the first Tree look.

import type { Role } from '../graph/rules'
import type { ResolvedNodeStyle } from './style'

/** The classic Tree style. A root is bark, a middle node is cut wood, a leaf is a leaf. */
export const TREE_ROLE_STYLE: Record<Role, ResolvedNodeStyle> = {
  root: { fill: '#3d322c', stroke: '#3d322c', text: '#f7f2ea' },
  middle: { fill: '#6b5a4c', stroke: '#6b5a4c', text: '#fbf7f0' },
  leaf: { fill: '#cde6ba', stroke: '#cde6ba', text: '#1b3220' },
}

/** An action that is done is a ripe fruit (classic). */
export const FRUIT_STYLE: ResolvedNodeStyle = { fill: '#f8d49b', stroke: '#f8d49b', text: '#482b0b' }

export const WOOD_DARK = '#3d322c'
export const WOOD = '#6b5a4c'
export const WOOD_LIGHT = '#8c7b6b'
export const SHOOT = '#86ad74'
export const VINE = '#a3b598'

export type Art = 'plate' | 'herbarium' | 'bronze' | 'ink' | 'classic'

/** How a goal label is framed. */
export type Frame = 'rules' | 'double' | 'box' | 'under' | 'none' | 'classic'

export interface ArtSpec {
  name: string
  /** The group in the select: prints and drawings, metal on a dark ground, or other. */
  family: 'print' | 'metal' | 'other'
  // The canvas
  ground: string
  /** A soft light at the middle of the canvas. */
  glow: string
  /** A soft shade at the edges of the canvas. */
  edge: string
  dark?: boolean
  /** A soft shadow on the ground under each trunk. */
  shadow: boolean
  // The labels
  frame: Frame
  lineWidth?: number
  /** The fill of a goal label, and of an action label. */
  label: string
  labelLeaf: string
  line: string
  lineMiddle?: string
  text: string
  textLeaf: string
  /** The text of an action that is done. */
  doneText: string
  // The type
  font: string
  rootFont?: string
  rootStyle: 'smallcaps' | 'caps' | 'italic' | 'plain'
  middleItalic: boolean
  /** Font sizes and weights: root, middle, action. */
  sizes: [number, number, number]
  weights: [number, number, number]
  card: string
  cardText: string
  cardSize: number
  cardItalic: boolean
  /** The notes of a goal are in italic, unless the font has no italic. Default true. */
  notesItalic?: boolean
  leader: string
  /** The done control: ring, fill, mark; and when done: fill, mark. */
  check: [string, string, string, string, string]
  /** A done action shows a filled seal of this colour before its title. */
  seal?: string
  // The wood
  woodDark: string
  wood: string
  /** The colour at the end of a branch that carries a leaf. */
  shoot: string
  /** An edge that is not a main branch. */
  vine: string
  woodFill: 'solid' | 'hatch' | 'metal' | 'round'
  /** The colour of the fine lines cut across hatched wood. */
  hatch?: string
  /** Three stops of a metal (light, middle, dark). */
  metal?: [string, string, string]
  /** The width of the wood, as a part of the classic width. */
  thickness: number
  // The leaves
  /** Round soft masses of foliage (the classic look). */
  blobs?: string[]
  /** Pale washes of colour behind the leaves. */
  wash?: string[]
  washOpacity?: number
  /** Single leaves along the twigs. None: no single leaves. */
  leaves?: string[]
  leafOpacity?: number
  leafOutline?: string
  /** The midrib of a leaf. With an outline, the midrib has the outline colour. */
  vein?: string
  /** The width of a leaf as a part of its length. */
  leafWidth?: number
  leafLength?: [number, number]
  /** More (above 1) or fewer (below 1) leaves than the default. */
  density?: number
  // The fruit of a done action
  fruit: [string, string] | null
  fruitOutline?: string
  fruitSize: number
  /** Fixed role colours, for the classic look. */
  roles?: Record<Role, ResolvedNodeStyle>
  fruitStyle?: ResolvedNodeStyle
}

// Each font comes from the craft of its art.
/** A 19th-century book face, as in the scientific journals that printed hand-coloured plates. */
const OLD_STANDARD = "'Old Standard TT', 'Iowan Old Style', Georgia, serif"
/** A typewriter face, as on the typed labels of a herbarium sheet. */
const COURIER = "'Courier Prime', 'Courier New', ui-monospace, monospace"
/** A flared Roman letter, as cut in a bronze plaque. */
const MARCELLUS = "'Marcellus', 'Iowan Old Style', Georgia, serif"
const MARCELLUS_SC = "'Marcellus SC', 'Marcellus', 'Iowan Old Style', Georgia, serif"
const JOST = "'Jost', ui-sans-serif, system-ui, sans-serif"


/** Type of a plate: small capitals for a root, italic for a middle goal, as in a plate caption. */
const PLATE_TYPE = {
  font: OLD_STANDARD,
  rootStyle: 'smallcaps' as const,
  middleItalic: true,
  sizes: [18.5, 17, 15.5] as [number, number, number],
  weights: [700, 400, 400] as [number, number, number],
  cardSize: 14,
  cardItalic: true,
}

/** Type of a herbarium: typed labels. A root is in capitals, a middle goal in italic. */
const TYPED = {
  font: COURIER,
  rootStyle: 'caps' as const,
  middleItalic: true,
  sizes: [14.5, 14.5, 14] as [number, number, number],
  weights: [700, 400, 400] as [number, number, number],
  cardSize: 12.5,
  cardItalic: true,
}

/** Type of the metal options: a cut Roman letter, small capitals for a root. Marcellus has no italic. */
const INSCRIBED = {
  font: MARCELLUS,
  rootFont: MARCELLUS_SC,
  rootStyle: 'plain' as const,
  middleItalic: false,
  sizes: [18, 17, 15.5] as [number, number, number],
  weights: [400, 400, 400] as [number, number, number],
  cardSize: 14,
  cardItalic: false,
  notesItalic: false,
}

/** Common parts of a print: light paper, ink on wood, a shadow on the ground. */
const PRINT = { family: 'print' as const, shadow: true, density: 1 }

/** Common parts of a metal option: a dark ground, thin metal wood, small metal leaves. */
const METAL = {
  family: 'metal' as const,
  dark: true,
  shadow: false,
  woodFill: 'metal' as const,
  thickness: 0.42,
  leafOpacity: 0.7,
  leafWidth: 0.34,
  leafLength: [9, 16] as [number, number],
  density: 1.1,
  fruitSize: 0.6,
}

/** A metal option from its ground colours and its metal. */
function metal(
  name: string,
  ground: string,
  glow: string,
  label: string,
  metalStops: [string, string, string],
  text: { text: string; textLeaf: string; doneText: string; cardText: string; mark: string },
  more: Partial<ArtSpec>,
): ArtSpec {
  const [light, middle, dark] = metalStops
  return {
    ...METAL,
    ...INSCRIBED,
    name,
    ground,
    glow,
    edge: 'rgba(0, 0, 0, 0.5)',
    frame: 'box',
    label,
    labelLeaf: label,
    line: middle,
    text: text.text,
    textLeaf: text.textLeaf,
    doneText: text.doneText,
    card: label,
    cardText: text.cardText,
    leader: middle + '80',
    check: [middle, label, text.mark, middle, ground],
    woodDark: light,
    wood: middle,
    shoot: dark,
    vine: middle + '6b',
    metal: metalStops,
    leaves: [middle, light, dark],
    fruit: [light, dark],
    ...more,
  }
}

export const ART: Record<Art, ArtSpec> = {
  // A hand-coloured plate: the engraving, with soft watercolour in the leaves.
  plate: {
    ...PRINT,
    ...PLATE_TYPE,
    name: 'Hand-coloured plate',
    ground: '#efe6d3',
    glow: 'rgba(253, 249, 238, 0.85)',
    edge: 'rgba(110, 82, 48, 0.14)',
    frame: 'rules',
    label: '#f3ecdd',
    labelLeaf: 'rgba(243, 236, 221, 0.94)',
    line: '#3a2a1e',
    text: '#2a1e15',
    textLeaf: '#33271d',
    doneText: '#8a1f24',
    card: 'rgba(239, 230, 212, 0.92)',
    cardText: '#4a3a2c',
    leader: '#8a7a63',
    check: ['#3a2a1e', '#f7f1e4', '#3a2a1e', '#3a2a1e', '#f7f1e4'],
    woodDark: '#3a2a1e',
    wood: '#4a3828',
    shoot: '#5f6b3a',
    vine: '#8a7a63',
    woodFill: 'hatch',
    hatch: 'rgba(243, 236, 221, 0.45)',
    thickness: 0.8,
    wash: ['#a9bf8a', '#c3cf9f', '#94ad78'],
    washOpacity: 0.2,
    leaves: ['#7f9b5a', '#99b06c', '#6a8a4e'],
    leafOpacity: 0.78,
    leafOutline: '#3a2a1e',
    leafWidth: 0.42,
    leafLength: [13, 23],
    fruit: ['#c2453b', '#8a1f24'],
    fruitOutline: '#3a2a1e',
    fruitSize: 1,
  },
  // A herbarium sheet: pressed, faded leaves on white card, and small specimen labels.
  herbarium: {
    ...PRINT,
    ...TYPED,
    name: 'Herbarium',
    ground: '#f4efe3',
    glow: 'rgba(255, 253, 246, 0.8)',
    edge: 'rgba(120, 100, 60, 0.12)',
    frame: 'box',
    label: '#fbf8f0',
    labelLeaf: '#fbf8f0',
    line: '#9c917c',
    text: '#2e2a22',
    textLeaf: '#3a352c',
    doneText: '#6b3b1d',
    card: 'rgba(244, 239, 227, 0.94)',
    cardText: '#5a5244',
    leader: '#a89c84',
    check: ['#5c5446', '#fbf8f0', '#5c5446', '#5c5446', '#fbf8f0'],
    woodDark: '#5b4a35',
    wood: '#6b5840',
    shoot: '#7d7a4c',
    vine: '#b0a58c',
    woodFill: 'solid',
    thickness: 0.5,
    leaves: ['#8d9566', '#a3a97a', '#7b8657', '#b7ae7c'],
    leafOpacity: 0.85,
    vein: 'rgba(244, 239, 227, 0.6)',
    leafWidth: 0.34,
    leafLength: [14, 26],
    fruit: ['#9c5a2c', '#6b3b1d'],
    fruitSize: 0.7,
  },
  // Bronze on ivory: the light member of the metal family.
  bronze: metal(
    'Ivory and bronze',
    '#efe8da',
    'rgba(252, 249, 242, 0.85)',
    '#f5f0e6',
    ['#c9a46a', '#8f6a34', '#5a3f1a'],
    { text: '#2b2116', textLeaf: '#3a2e20', doneText: '#7a3f17', cardText: '#5a4a34', mark: '#8a6a3a' },
    {
      dark: false,
      shadow: true,
      edge: 'rgba(110, 84, 50, 0.14)',
      labelLeaf: 'rgba(245, 240, 230, 0.94)',
      line: '#8a6a3a',
      card: 'rgba(239, 232, 218, 0.94)',
      check: ['#8a6a3a', '#f8f4ec', '#8a6a3a', '#8a6a3a', '#f8f4ec'],
      woodDark: '#7a5a2c',
      wood: '#8f6c38',
      shoot: '#8a7a48',
      thickness: 0.5,
      leaves: ['#a88e62', '#c2a978', '#8d7448'],
      density: 1,
    },
  ),
  // A brush painting: charcoal ink, soft green washes, and a red seal for each done action.
  ink: {
    name: 'Ink wash',
    family: 'other',
    ground: '#f3f1ea',
    glow: 'rgba(255, 254, 250, 0.8)',
    edge: 'rgba(80, 76, 62, 0.1)',
    shadow: true,
    frame: 'none',
    label: 'rgba(246, 244, 238, 0.95)',
    labelLeaf: 'rgba(246, 244, 238, 0.9)',
    line: 'transparent',
    text: '#1d1c19',
    textLeaf: '#2f2d28',
    doneText: '#9e2b22',
    font: JOST,
    rootStyle: 'plain',
    middleItalic: false,
    sizes: [17, 15, 14.5],
    weights: [500, 500, 400],
    card: 'rgba(243, 241, 234, 0.92)',
    cardText: '#57534a',
    cardSize: 12.5,
    cardItalic: false,
    leader: '#a19c90',
    check: ['#26241f', '#ffffff', '#26241f', '#a8322a', '#ffffff'],
    seal: '#a8322a',
    woodDark: '#1f1e1b',
    wood: '#2c2a26',
    shoot: '#4a4a40',
    vine: 'rgba(60, 58, 52, 0.4)',
    woodFill: 'solid',
    thickness: 0.9,
    wash: ['#9db38c', '#b6c6a2', '#8ea67d', '#c3d0b0'],
    washOpacity: 0.16,
    leaves: ['#3f4a3a', '#56634d', '#2e3329'],
    leafOpacity: 0.8,
    leafWidth: 0.24,
    leafLength: [15, 27],
    density: 0.5,
    fruit: null,
    fruitSize: 0,
  },
  // The first Tree look: round wood labels and soft green foliage.
  classic: {
    name: 'Classic',
    family: 'other',
    ground: '#eef3ea',
    glow: 'transparent',
    edge: 'transparent',
    shadow: true,
    frame: 'classic',
    label: TREE_ROLE_STYLE.middle.fill,
    labelLeaf: TREE_ROLE_STYLE.leaf.fill,
    line: 'transparent',
    text: TREE_ROLE_STYLE.middle.text,
    textLeaf: TREE_ROLE_STYLE.leaf.text,
    doneText: FRUIT_STYLE.text,
    font: 'inherit',
    rootStyle: 'plain',
    middleItalic: false,
    sizes: [16, 15, 14],
    weights: [600, 600, 600],
    card: '#fffdf6',
    cardText: '#3a3a35',
    cardSize: 12,
    cardItalic: false,
    leader: VINE,
    check: ['#1f6a49', '#ffffff', '#1f6a49', '#1f6a49', '#ffffff'],
    woodDark: WOOD_DARK,
    wood: WOOD,
    shoot: SHOOT,
    vine: VINE,
    woodFill: 'round',
    thickness: 1,
    blobs: ['#9ccb86', '#b9dba1', '#84b974', '#d0e7b9'],
    fruit: ['#f8bd6a', '#df7d33'],
    fruitSize: 1,
    roles: TREE_ROLE_STYLE,
    fruitStyle: FRUIT_STYLE,
  },
}

/** The options in the order of the select. */
export const ART_ORDER = Object.keys(ART) as Art[]

export const ART_NAMES: [Art, string][] = ART_ORDER.map((id) => [id, ART[id].name])

const rolesCache = new Map<Art, { roles: Record<Role, ResolvedNodeStyle>; fruit: ResolvedNodeStyle }>()

/** The colours of the labels of each role in an art option. */
export function artRoles(art: Art): { roles: Record<Role, ResolvedNodeStyle>; fruit: ResolvedNodeStyle } {
  const cached = rolesCache.get(art)
  if (cached) return cached
  const a = ART[art]
  const out =
    a.roles && a.fruitStyle
      ? { roles: a.roles, fruit: a.fruitStyle }
      : (() => {
          // A goal is a knot in the wood: wood colour, with light text. An action is in a cluster of leaves.
          const text = knotText(art)
          return {
            roles: {
              root: { fill: knotFill(art, 1), stroke: a.woodDark, text },
              middle: { fill: knotFill(art, 2), stroke: a.woodDark, text },
              leaf: { fill: clumpFill(art), stroke: 'transparent', text: a.textLeaf },
            },
            fruit: { fill: clumpFill(art), stroke: 'transparent', text: a.doneText },
          }
        })()
  rolesCache.set(art, out)
  return out
}

// ---------------------------------------------------------------------------
// Colour arithmetic, for the knots, the leaf clusters and the contrast test.

export type RGBA = [number, number, number, number]

export function parseColor(color: string): RGBA {
  const hex = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(color)
  if (hex) {
    const n = parseInt(hex[1], 16)
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255, hex[2] ? parseInt(hex[2], 16) / 255 : 1]
  }
  const rgba = /^rgba?\(([^)]+)\)$/.exec(color)
  if (rgba) {
    const [r, g, b, a] = rgba[1].split(',').map((v) => parseFloat(v))
    return [r, g, b, a ?? 1]
  }
  throw new Error(`Cannot read the colour ${color}`)
}

/** A colour with transparency, painted on an opaque colour. */
export function over(top: RGBA, below: RGBA): RGBA {
  const a = top[3]
  return [top[0] * a + below[0] * (1 - a), top[1] * a + below[1] * (1 - a), top[2] * a + below[2] * (1 - a), 1]
}

export function luminance([r, g, b]: RGBA): number {
  const f = (v: number) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
}

/** The contrast of a text colour on a fill, both painted on the ground. */
export function contrastOn(text: string, fill: string, ground: string): number {
  const back = over(parseColor(fill), parseColor(ground))
  const front = over(parseColor(text), back)
  const [l1, l2] = [luminance(front), luminance(back)].sort((x, y) => y - x)
  return (l1 + 0.05) / (l2 + 0.05)
}

function hexOf([r, g, b]: RGBA): string {
  return '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')
}

/** An opaque mix of two colours on the ground. t = 0: the first colour. t = 1: the second. */
function mix(a: string, b: string, t: number, ground: string): string {
  const g = parseColor(ground)
  const p = over(parseColor(a), g)
  const q = over(parseColor(b), g)
  return hexOf([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t, 1])
}

/** The level from which the wood has its lightest tone. */
export const LIGHTEST_LEVEL = 4

const knotCache = new Map<string, string>()
const knotTextCache = new Map<Art, string>()
const clumpCache = new Map<Art, string>()
const stageCache = new Map<Art, { vars: Record<string, string>; data: Record<string, string> }>()

/** The text on a knot of wood. */
export function knotText(art: Art): string {
  const cached = knotTextCache.get(art)
  if (cached) return cached
  const a = ART[art]
  const out = a.roles ? a.roles.middle.text : mix(a.label, a.label, 0, a.ground)
  knotTextCache.set(art, out)
  return out
}

/**
 * The wood of a goal at a level. Level 1 (a root) is the darkest. Each level away from the
 * root is lighter, as young wood is, up to the lightest tone that keeps the text readable (4.6:1).
 */
export function knotFill(art: Art, level: number): string {
  const key = `${art}:${level}`
  const known = knotCache.get(key)
  if (known) return known
  const a = ART[art]
  const dark = a.roles ? a.roles.root.fill : a.woodDark
  const wood = a.roles ? a.roles.middle.fill : a.wood
  const text = knotText(art)
  // From the dark wood, to the wood, then toward the paper.
  const along = (t: number) => (t <= 0.5 ? mix(dark, wood, t * 2, a.ground) : mix(wood, a.ground, (t - 0.5) * 2, a.ground))
  let low = 0
  let high = 1
  for (let i = 0; i < 18; i++) {
    const t = (low + high) / 2
    if (contrastOn(text, along(t), a.ground) >= 4.6) low = t
    else high = t
  }
  const step = Math.min(1, Math.max(0, level - 1) / (LIGHTEST_LEVEL - 1))
  const fill = along(low * step)
  knotCache.set(key, fill)
  return fill
}

/** The pale colour inside the leaves round an action: the paper, with a little of the leaf colour. */
export function clumpFill(art: Art): string {
  const cached = clumpCache.get(art)
  if (cached) return cached
  const a = ART[art]
  let out: string
  if (a.roles) {
    out = a.roles.leaf.fill
  } else {
    const paper = mix(a.labelLeaf, a.labelLeaf, 0, a.ground)
    const leaf = a.leaves?.[0] ?? a.shoot
    out = paper
    for (const t of [0.2, 0.15, 0.1, 0.05, 0]) {
      const fill = mix(paper, leaf, t, a.ground)
      if (contrastOn(a.textLeaf, fill, a.ground) >= 4.6 && contrastOn(a.doneText, fill, a.ground) >= 4.6) {
        out = fill
        break
      }
    }
  }
  clumpCache.set(art, out)
  return out
}

/** The colours at the two ends of a branch: dark at a root, lighter at a leaf. */
export function branchTones(parent: Role, child: Role, art: Art = 'classic'): [string, string] {
  const palette = ART[art]
  const from = parent === 'root' ? palette.woodDark : palette.wood
  const to = child === 'leaf' ? palette.shoot : palette.wood
  return [from, to]
}

/** The CSS variables and data attributes that the style sheet reads for an art option. */
export function artStage(art: Art): { vars: Record<string, string>; data: Record<string, string> } {
  const cached = stageCache.get(art)
  if (cached) return cached
  const a = ART[art]
  const vars: Record<string, string> = {
    '--art-ground': a.ground,
    '--art-glow': a.glow,
    '--art-edge': a.edge,
    '--art-font': a.font,
    '--art-root-font': a.rootFont ?? a.font,
    '--art-line': a.line,
    '--art-line-w': `${a.lineWidth ?? 1}px`,
    '--art-label': a.label,
    '--art-text': a.text,
    '--art-size-root': `${a.sizes[0]}px`,
    '--art-size-middle': `${a.sizes[1]}px`,
    '--art-size-leaf': `${a.sizes[2]}px`,
    '--art-weight-root': String(a.weights[0]),
    '--art-weight-middle': String(a.weights[1]),
    '--art-weight-leaf': String(a.weights[2]),
    '--art-middle-style': a.middleItalic ? 'italic' : 'normal',
    '--art-card': a.card,
    '--art-card-text': a.cardText,
    '--art-card-size': `${a.cardSize}px`,
    '--art-card-style': a.cardItalic ? 'italic' : 'normal',
    '--art-notes-style': a.notesItalic === false ? 'normal' : 'italic',
    '--art-leader': a.leader,
    '--art-check-ring': a.check[0],
    '--art-check-fill': a.check[1],
    '--art-check-mark': a.check[2],
    '--art-check-done': a.check[3],
    '--art-check-done-mark': a.check[4],
    '--art-seal': a.seal ?? 'currentColor',
  }
  vars['--art-wood-dark'] = a.woodDark
  vars['--art-hatch'] = a.hatch ?? 'transparent'
  const data: Record<string, string> = { 'data-frame': a.frame, 'data-root': a.rootStyle, 'data-wood': a.woodFill }
  if (a.dark) data['data-dark'] = ''
  if (a.seal) data['data-seal'] = ''
  const out = { vars, data }
  stageCache.set(art, out)
  return out
}
