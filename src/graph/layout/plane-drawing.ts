import { buildHalfEdgeMesh, type RotationSystem } from '@khalidsaidi/topoloom/embedding'
import { GraphBuilder } from '@khalidsaidi/topoloom/graph'
import { testPlanarity } from '@khalidsaidi/topoloom/planarity'
import type { LayoutEdge, LayoutPoint } from './layout-geometry.ts'

export type PlaneDrawing = { planar: boolean; points?: LayoutPoint[] }

function drawTree(neighbors: readonly number[][]): LayoutPoint[] {
  const root = neighbors.reduce((best, list, index) => list.length > neighbors[best].length ? index : best, 0)
  const order = [{ vertex: root, parent: -1, depth: 0 }]
  for (let i = 0; i < order.length; i++) {
    const { vertex, parent, depth } = order[i]
    for (const next of neighbors[vertex]) if (next !== parent) order.push({ vertex: next, parent: vertex, depth: depth + 1 })
  }
  const points: LayoutPoint[] = []
  // A depth-first leaf order keeps each subtree inside a separate horizontal interval.
  const stack = [root]
  const leafOrder: number[] = []
  const parents = new Map(order.map(({ vertex, parent }) => [vertex, parent]))
  while (stack.length) {
    const vertex = stack.pop()!
    const children = neighbors[vertex].filter((next) => next !== parents.get(vertex))
    if (children.length) stack.push(...children)
    else leafOrder.push(vertex)
  }
  const leafSlots = new Map(leafOrder.map((vertex, slot) => [vertex, slot]))
  for (const { vertex, parent, depth } of order.reverse()) {
    const children = neighbors[vertex].filter((next) => next !== parent)
    const x = children.length ? (points[children[0]].x + points[children[children.length - 1]].x) / 2 : leafSlots.get(vertex)!
    points[vertex] = { x, y: depth }
  }
  return points
}

function drawCycle(neighbors: readonly number[][]): LayoutPoint[] {
  const points: LayoutPoint[] = []
  let vertex = 0
  let previous = -1
  for (let i = 0; i < neighbors.length; i++) {
    const angle = 2 * Math.PI * i / neighbors.length - Math.PI / 2
    points[vertex] = { x: Math.cos(angle), y: Math.sin(angle) }
    const next = neighbors[vertex].find((neighbor) => neighbor !== previous)!
    previous = vertex
    vertex = next
  }
  return points
}

function canonicalOrder(rotation: RotationSystem, outerFace: readonly number[]) {
  const neighbors = rotation.order.map((entries) => entries.map(({ to }) => to))
  const [first, second, top] = outerFace
  const contour = [first, top, second]
  const removed = new Set<number>()
  const steps: { vertex: number; left: number; right: number }[] = []

  // Remove chordless contour vertices until only the base edge remains.
  while (removed.size < neighbors.length - 2) {
    const boundary = new Set(contour)
    const slot = contour.findIndex((vertex, index) => index > 0 && index < contour.length - 1 &&
      neighbors[vertex].every((next) => !boundary.has(next) || next === contour[index - 1] || next === contour[index + 1]))
    if (slot < 0) throw new Error('Missing chordless contour vertex')
    const vertex = contour[slot]
    const left = contour[slot - 1]
    const right = contour[slot + 1]
    const active = neighbors[vertex].filter((next) => !removed.has(next))
    const start = active.indexOf(left)
    const end = active.indexOf(right)
    if (start < 0 || end < 0) throw new Error('Invalid contour neighbors')
    const direction = active[(start + 1) % active.length] === right ? -1 : 1
    const interior: number[] = []
    for (let i = (start + direction + active.length) % active.length; i !== end; i = (i + direction + active.length) % active.length) {
      interior.push(active[i])
    }
    contour.splice(slot, 1, ...interior)
    steps.push({ vertex, left, right })
    removed.add(vertex)
  }
  return { first, second, steps: steps.reverse() }
}

// The de Fraysseix–Pach–Pollack shift method keeps the contour on slopes ±1.
function drawTriangulation(rotation: RotationSystem, outerFace: readonly number[]): LayoutPoint[] {
  const { first, second, steps } = canonicalOrder(rotation, outerFace)
  const points: LayoutPoint[] = []
  const groups: number[][] = []
  points[first] = { x: 0, y: 0 }
  points[second] = { x: 0, y: 0 }
  groups[first] = [first]
  groups[second] = [second]
  const contour = [first, second]

  for (const { vertex, left, right } of steps) {
    const start = contour.indexOf(left)
    const end = contour.indexOf(right)
    for (let i = start + 1; i < contour.length; i++) {
      for (const shifted of groups[contour[i]]) points[shifted].x += i < end ? 1 : 2
    }
    const a = points[left], b = points[right]
    points[vertex] = { x: (a.x + b.x + b.y - a.y) / 2, y: (b.x - a.x + a.y + b.y) / 2 }
    groups[vertex] = [vertex]
    for (let i = start + 1; i < end; i++) groups[vertex].push(...groups[contour[i]])
    contour.splice(start + 1, end - start - 1, vertex)
  }
  return points.map(({ x, y }) => ({ x, y: -y }))
}

function missingFaceEdge(faces: readonly number[][], neighbors: readonly Set<number>[]): LayoutEdge | undefined {
  for (const face of faces) {
    for (let i = 0; i < face.length; i++) {
      for (let j = i + 2; j < face.length; j++) {
        const a = face[i], b = face[j]
        if (a !== b && !neighbors[a].has(b)) return [a, b]
      }
    }
  }
}

export function drawPlaneComponent(size: number, edges: readonly LayoutEdge[], neighbors: readonly number[][]): PlaneDrawing {
  if (size === 1) return { planar: true, points: [{ x: 0, y: 0 }] }
  if (edges.length === size - 1) return { planar: true, points: drawTree(neighbors) }
  if (neighbors.every(({ length }) => length === 2)) return { planar: true, points: drawCycle(neighbors) }
  if (edges.length > 3 * size - 6) return { planar: false }

  const builder = new GraphBuilder()
  for (let i = 0; i < size; i++) builder.addVertex()
  for (const [a, b] of edges) builder.addEdge(a, b)
  const adjacency = neighbors.map((list) => new Set(list))
  let graph = builder.build()
  let result = testPlanarity(graph)
  if (!result.planar) return { planar: false }

  // Temporary face diagonals make the connected embedding maximal planar.
  // They are used only to compute positions and are never drawn or saved.
  for (;;) {
    const mesh = buildHalfEdgeMesh(graph, result.embedding)
    const faces = mesh.faces.map((face) => face.map((halfEdge) => mesh.origin[halfEdge]))
    const diagonal = missingFaceEdge(faces, adjacency)
    if (!diagonal) return { planar: true, points: drawTriangulation(result.embedding, faces[0]) }
    const [a, b] = diagonal
    adjacency[a].add(b)
    adjacency[b].add(a)
    builder.addEdge(a, b)
    graph = builder.build()
    result = testPlanarity(graph)
    if (!result.planar) return { planar: true }
  }
}
