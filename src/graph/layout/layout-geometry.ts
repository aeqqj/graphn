export type LayoutPoint = { x: number; y: number }
export type LayoutEdge = readonly [number, number]

export function distanceSquared(a: LayoutPoint, b: LayoutPoint) {
  return (a.x - b.x) ** 2 + (a.y - b.y) ** 2
}

const orientation = (a: LayoutPoint, b: LayoutPoint, c: LayoutPoint) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)

export function pointOnSegment(point: LayoutPoint, a: LayoutPoint, b: LayoutPoint) {
  return Math.abs(orientation(a, b, point)) < 1e-7 &&
    (point.x - a.x) * (point.x - b.x) + (point.y - a.y) * (point.y - b.y) <= 1e-7
}

export function edgesIntersect(points: readonly LayoutPoint[], [i, j]: LayoutEdge, [k, l]: LayoutEdge) {
  if (i === k || i === l || j === k || j === l) return false
  const a = points[i], b = points[j], c = points[k], d = points[l]
  if (Math.max(a.x, b.x) < Math.min(c.x, d.x) || Math.max(c.x, d.x) < Math.min(a.x, b.x) ||
      Math.max(a.y, b.y) < Math.min(c.y, d.y) || Math.max(c.y, d.y) < Math.min(a.y, b.y)) return false
  const abc = orientation(a, b, c), abd = orientation(a, b, d)
  const cda = orientation(c, d, a), cdb = orientation(c, d, b)
  return (abc * abd < 0 && cda * cdb < 0) ||
    (Math.abs(abc) < 1e-7 && pointOnSegment(c, a, b)) || (Math.abs(abd) < 1e-7 && pointOnSegment(d, a, b)) ||
    (Math.abs(cda) < 1e-7 && pointOnSegment(a, c, d)) || (Math.abs(cdb) < 1e-7 && pointOnSegment(b, c, d))
}

export function countCrossings(points: readonly LayoutPoint[], edges: readonly LayoutEdge[]) {
  let total = 0
  for (let i = 0; i < edges.length; i++) {
    for (let j = 0; j < i; j++) if (edgesIntersect(points, edges[i], edges[j])) total++
  }
  return total
}

export function bounds(points: readonly LayoutPoint[]) {
  if (!points.length) return { left: 0, top: 0, width: 0, height: 0 }
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity
  for (const { x, y } of points) {
    left = Math.min(left, x)
    top = Math.min(top, y)
    right = Math.max(right, x)
    bottom = Math.max(bottom, y)
  }
  return { left, top, width: right - left, height: bottom - top }
}
