import type { GraphModel } from '../model/graph.ts'
import { bounds, countCrossings, distanceSquared, pointOnSegment, type LayoutEdge, type LayoutPoint } from './layout-geometry.ts'
import { drawPlaneComponent } from './plane-drawing.ts'
import { normalizePoints, reduceCrossings } from './reduce-crossings.ts'

export type CleanLayoutStatus = { kind: 'planar' | 'nonplanar' | 'approximate'; crossings: number }

function isPlaneDrawing(points: readonly LayoutPoint[], edges: readonly LayoutEdge[]) {
  if (points.some((point, i) => !Number.isFinite(point.x) || !Number.isFinite(point.y) ||
    points.slice(0, i).some((other) => distanceSquared(point, other) < 1e-12))) return false
  if (edges.some(([a, b]) => points.some((point, i) => i !== a && i !== b && pointOnSegment(point, points[a], points[b])))) return false
  return countCrossings(points, edges) === 0
}

export function createCleanLayout(graph: GraphModel, previous?: ReadonlyMap<string, LayoutPoint>) {
  const byId = new Map(graph.nodes.map(({ id }, index) => [id, index]))
  const adjacency = graph.nodes.map(() => [] as number[])
  for (const { source, target } of graph.edges) {
    const a = byId.get(source)!, b = byId.get(target)!
    adjacency[a].push(b)
    adjacency[b].push(a)
  }

  const seen = new Set<number>()
  const components: { ids: string[]; points: LayoutPoint[]; rect: ReturnType<typeof bounds> }[] = []
  let nonplanar = false
  let approximate = false
  let crossings = 0
  for (let first = 0; first < graph.nodes.length; first++) {
    if (seen.has(first)) continue
    const vertices = [first]
    seen.add(first)
    for (let i = 0; i < vertices.length; i++) {
      for (const next of adjacency[vertices[i]]) {
        if (seen.has(next)) continue
        seen.add(next)
        vertices.push(next)
      }
    }
    const localIndex = new Map(vertices.map((vertex, index) => [vertex, index]))
    const neighbors = vertices.map((vertex) => adjacency[vertex].map((next) => localIndex.get(next)!))
    const edges: LayoutEdge[] = []
    neighbors.forEach((list, a) => { for (const b of list) if (a < b) edges.push([a, b]) })
    const ids = vertices.map((vertex) => graph.nodes[vertex].id)

    let points: LayoutPoint[] | undefined
    try {
      const drawing = drawPlaneComponent(vertices.length, edges, neighbors)
      nonplanar ||= !drawing.planar
      if (drawing.points?.length === vertices.length && isPlaneDrawing(drawing.points, edges)) {
        points = normalizePoints(drawing.points, 160 * Math.sqrt(vertices.length))
      }
      approximate ||= drawing.planar && !points
    } catch {
      approximate = true
    }
    if (!points) {
      const baseline = previous && ids.every((id) => previous.has(id)) ? ids.map((id) => previous.get(id)!) : undefined
      const fallback = reduceCrossings(edges, neighbors, baseline)
      points = fallback.points
      crossings += fallback.crossings
    }
    components.push({ ids, points, rect: bounds(points) })
  }

  const margin = 92
  let width = 0
  let area = 0
  for (const { rect } of components) {
    width = Math.max(width, rect.width + margin)
    area += (rect.width + margin) * (rect.height + margin)
  }
  width = Math.max(width, Math.sqrt(1.4 * area))
  components.sort((a, b) => b.rect.height - a.rect.height)
  const positions = new Map<string, LayoutPoint>()
  let x = 0, y = 0, rowHeight = 0
  for (const { ids, points, rect } of components) {
    if (x + rect.width + margin > width && x) {
      x = 0
      y += rowHeight + margin
      rowHeight = 0
    }
    ids.forEach((id, i) => positions.set(id, { x: x + points[i].x - rect.left, y: y + points[i].y - rect.top }))
    rowHeight = Math.max(rowHeight, rect.height)
    x += rect.width + margin
  }
  const arranged = bounds([...positions.values()])
  for (const position of positions.values()) {
    position.x -= arranged.left + arranged.width / 2
    position.y -= arranged.top + arranged.height / 2
  }

  const status: CleanLayoutStatus = { kind: nonplanar ? 'nonplanar' : approximate ? 'approximate' : 'planar', crossings }
  return { positions, status }
}
