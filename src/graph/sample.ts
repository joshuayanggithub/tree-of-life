// The example graph. Each prototype shows it, and the tests use it.

import { applyPositions, tidy } from './layout'
import { emptyDocument, NODE_HEIGHT, NODE_WIDTH } from './model'
import type { GoalDocument, Id } from './model'

export interface SampleNode {
  id: Id
  title: string
  notes?: string
}

export interface SampleEdge {
  parent: Id
  child: Id
  text?: string
}

const NODES: SampleNode[] = [
  { id: 'world', title: 'I want to help change the world' },
  { id: 'hunger', title: 'I care about world hunger', notes: 'No person should go without food.' },
  { id: 'impact', title: 'I want to maximize my impact' },
  { id: 'knowledge', title: 'I want to move science forward' },
  { id: 'foodbank', title: 'Volunteer at the food bank each Saturday' },
  { id: 'give', title: 'Give 10% of my income to effective charities' },
  { id: 'career', title: 'Build a career with high leverage' },
  { id: 'research', title: 'Join a research lab this semester' },
  { id: 'health', title: 'I want a long and healthy life' },
  { id: 'exercise', title: 'Exercise four times a week' },
]

const EDGES: SampleEdge[] = [
  { parent: 'world', child: 'hunger', text: 'World hunger is the most important problem' },
  { parent: 'world', child: 'impact', text: 'Effort is limited, thus direction is important' },
  { parent: 'world', child: 'knowledge' },
  { parent: 'hunger', child: 'foodbank', text: 'Direct help, near my home' },
  { parent: 'hunger', child: 'give' },
  { parent: 'impact', child: 'give', text: 'Money goes where it does the most good' },
  { parent: 'impact', child: 'career' },
  { parent: 'knowledge', child: 'research' },
  { parent: 'health', child: 'exercise' },
  { parent: 'health', child: 'career', text: 'Work that I can sustain' },
]

export function sampleDocument(): GoalDocument {
  return buildDocument(NODES, EDGES)
}

/** A document from a list of nodes and a list of edges, arranged with Tidy. */
export function buildDocument(nodes: SampleNode[], edges: SampleEdge[]): GoalDocument {
  const doc = emptyDocument()
  nodes.forEach((n, i) => {
    doc.nodes[n.id] = {
      id: n.id,
      title: n.title,
      notes: n.notes ?? '',
      x: i * 10,
      y: 0,
      w: NODE_WIDTH,
      h: n.notes ? NODE_HEIGHT + 24 : NODE_HEIGHT,
      style: {},
      z: 100 + i,
    }
  })
  edges.forEach((e, i) => {
    const id = `${e.parent}-${e.child}`
    doc.edges[id] = {
      id,
      parent: e.parent,
      child: e.child,
      kind: 'curved',
      bend: null,
      card: e.text ? { text: e.text, dx: 0, dy: 0, w: 170 } : null,
      style: {},
      z: i,
    }
  })
  return applyPositions(doc, tidy(doc, { gapX: 60, gapY: 130 }))
}
