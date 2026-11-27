import type { GraphEdge, GraphModel } from './graph'

export type LayoutNode = {
  id: string
  x: number
  y: number
  homeX: number
  homeY: number
  manuallyPlaced: boolean
  held: boolean
}

export type LayoutState = Map<string, LayoutNode>

export const LAYOUT_STEP = 1 / 120
const MAX_SPEED = 1000
const REST_SPEED = 3
const START_ANGLES = [0.2, 1.05, 1.9, 2.65, 3.45, 4.25, 5.05, 5.8]

export function createLayout(graph: GraphModel): LayoutState {
  const layout: LayoutState = new Map()
  const radius = 220

  graph.nodes.forEach((node, index) => {
    const angle = START_ANGLES[index % START_ANGLES.length]
    const ring = radius + (index % 3) * 28
    layout.set(node.id, {
      id: node.id,
      x: Math.cos(angle) * ring,
      y: Math.sin(angle) * ring,
      homeX: 0,
      homeY: 0,
      manuallyPlaced: false,
      held: false,
    })
  })

  // Solve before the first draw so fitting uses the resting graph.
  for (let step = 0; step < 960; step += 1) {
    if (!tickLayout(layout, graph.edges, false)) break
  }
  for (const node of layout.values()) {
    node.homeX = node.x
    node.homeY = node.y
  }
  return layout
}

// Overdamped: forces set this step's velocity directly, without storing momentum.
export function tickLayout(layout: LayoutState, edges: GraphEdge[], anchor = true): boolean {
  const nodes = [...layout.values()]
  // The resting arrangement resists slow rotation and reshuffling after a drag.
  const tether = anchor ? 5 : 0
  const forces = new Map(nodes.map((node) => [node.id, {
    x: -node.x * 2.5 + (node.homeX - node.x) * tether,
    y: -node.y * 2.5 + (node.homeY - node.y) * tether,
  }]))

  for (let i = 0; i < nodes.length; i += 1) {
    for (let j = i + 1; j < nodes.length; j += 1) {
      const a = nodes[i]
      const b = nodes[j]
      const dx = b.x - a.x
      const dy = b.y - a.y
      const distance = Math.hypot(dx, dy)
      const softenedDistance = Math.max(distance, 24)
      const force = 1_100_000 / (softenedDistance * softenedDistance)
      const angle = (j * (j - 1) / 2 + i) * 2.399963229728653
      const fx = (distance ? dx / distance : Math.cos(angle)) * force
      const fy = (distance ? dy / distance : Math.sin(angle)) * force
      const forceA = forces.get(a.id)!
      const forceB = forces.get(b.id)!
      forceA.x -= fx
      forceA.y -= fy
      forceB.x += fx
      forceB.y += fy
    }
  }

  for (const edge of edges) {
    const source = layout.get(edge.source)
    const target = layout.get(edge.target)
    if (!source || !target) continue

    const dx = target.x - source.x
    const dy = target.y - source.y
    const distance = Math.hypot(dx, dy)
    if (!distance) continue // Repulsion separates overlapping nodes first.
    const restLength = 142 + edge.weight * 5
    const spring = (distance - restLength) * 12
    const fx = (dx / distance) * spring
    const fy = (dy / distance) * spring
    const sourceForce = forces.get(source.id)!
    const targetForce = forces.get(target.id)!
    sourceForce.x += fx
    sourceForce.y += fy
    targetForce.x -= fx
    targetForce.y -= fy
  }

  const speed = (force: { x: number; y: number }) => Math.hypot(force.x, force.y)
  if (!nodes.some((node) => !node.manuallyPlaced && !node.held && speed(forces.get(node.id)!) > REST_SPEED)) return false

  for (const node of nodes) {
    if (node.manuallyPlaced || node.held) continue
    const force = forces.get(node.id)!
    const magnitude = speed(force)
    const dt = magnitude > MAX_SPEED ? LAYOUT_STEP * MAX_SPEED / magnitude : LAYOUT_STEP
    node.x += force.x * dt
    node.y += force.y * dt
  }
  return true
}
