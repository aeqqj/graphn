import { bounds, countCrossings, distanceSquared, edgesIntersect, type LayoutEdge, type LayoutPoint } from './layout-geometry.ts'

export function normalizePoints(points: readonly LayoutPoint[], extent: number): LayoutPoint[] {
  const { left, top, width, height } = bounds(points)
  const scale = extent / (Math.max(width, height) || 1)
  return points.map(({ x, y }) => ({ x: (x - left - width / 2) * scale, y: (y - top - height / 2) * scale }))
}

function separated(points: readonly LayoutPoint[], gap: number) {
  return points.every((point, i) => points.slice(0, i).every((other) => distanceSquared(point, other) >= gap ** 2))
}

export function reduceCrossings(edges: readonly LayoutEdge[], neighbors: readonly number[][], baseline?: LayoutPoint[]) {
  const size = neighbors.length
  const extent = 145 * Math.sqrt(size)
  const gap = 32
  const circle = neighbors.map((_, i) => {
    const angle = 2 * Math.PI * i / size - Math.PI / 2
    return { x: Math.cos(angle), y: Math.sin(angle) }
  })
  const spiral = neighbors.map((_, i) => {
    const angle = i * Math.PI * (3 - Math.sqrt(5))
    return { x: Math.sqrt(i) * Math.cos(angle), y: Math.sqrt(i) * Math.sin(angle) }
  })
  const length = (points: readonly LayoutPoint[]) => edges.reduce((total, [a, b]) => total + distanceSquared(points[a], points[b]), 0)
  const alternatives = baseline ? [circle, baseline] : [circle]
  let points = normalizePoints(spiral, extent)
  let crossings = countCrossings(points, edges)
  let cost = length(points)
  for (const alternative of alternatives) {
    const candidate = normalizePoints(alternative, extent)
    if (!separated(candidate, gap)) continue
    const intersections = countCrossings(candidate, edges)
    const candidateCost = length(candidate)
    if (intersections < crossings || (intersections === crossings && candidateCost < cost)) {
      points = candidate
      crossings = intersections
      cost = candidateCost
    }
  }

  const incident = neighbors.map(() => [] as number[])
  edges.forEach(([a, b], index) => { incident[a].push(index); incident[b].push(index) })
  const order = neighbors.map((_, i) => i).sort((a, b) => neighbors[b].length - neighbors[a].length)
  // Each move only changes comparisons involving an edge incident to that vertex.
  let comparisonsLeft = 4_000_000
  const incidentCrossings = (vertex: number) => {
    let total = 0
    for (const edge of incident[vertex]) {
      for (const other of edges) if (edgesIntersect(points, edges[edge], other)) total++
    }
    return total
  }

  for (const step of [extent * 0.22, extent * 0.11, extent * 0.055]) {
    for (const vertex of order) {
      const comparisonCost = edges.length * incident[vertex].length
      if (comparisonsLeft < comparisonCost * 2) return { points, crossings }
      const from = points[vertex]
      const adjacent = neighbors[vertex]
      const center = adjacent.reduce(({ x, y }, i) => ({ x: x + points[i].x / adjacent.length, y: y + points[i].y / adjacent.length }), { x: 0, y: 0 })
      const proposals = [center, ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({
        x: from.x + Math.cos(i * Math.PI / 4) * step, y: from.y + Math.sin(i * Math.PI / 4) * step,
      }))]
      const base = incidentCrossings(vertex)
      const baseLength = adjacent.reduce((total, i) => total + distanceSquared(from, points[i]), 0)
      comparisonsLeft -= comparisonCost
      let best = from
      let bestCrossings = base
      let bestLength = baseLength
      for (const proposal of proposals) {
        if (comparisonsLeft < comparisonCost) break
        if (points.some((other, i) => i !== vertex && distanceSquared(proposal, other) < gap ** 2)) continue
        points[vertex] = proposal
        const nextCrossings = incidentCrossings(vertex)
        comparisonsLeft -= comparisonCost
        const nextLength = adjacent.reduce((total, i) => total + distanceSquared(proposal, points[i]), 0)
        if (nextCrossings < bestCrossings || (nextCrossings === bestCrossings && nextLength < bestLength)) {
          best = proposal
          bestCrossings = nextCrossings
          bestLength = nextLength
        }
      }
      points[vertex] = best
      crossings += bestCrossings - base
    }
  }
  return { points, crossings }
}
