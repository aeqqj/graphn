import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createCleanLayout } from '../src/graph/layout/clean-layout.ts'
import { countCrossings, pointOnSegment, type LayoutEdge } from '../src/graph/layout/layout-geometry.ts'
import type { GraphModel } from '../src/graph/model/graph.ts'

function graphWith(size: number, edges: readonly LayoutEdge[]): GraphModel {
  return {
    nodes: Array.from({ length: size }, (_, i) => ({ id: `n${i}`, label: `Node ${i}`, group: 'test', accent: '#123456' })),
    edges: edges.map(([a, b], i) => ({ id: `e${i}`, source: `n${a}`, target: `n${b}`, weight: i - 3 })),
  }
}

const k4: LayoutEdge[] = [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]]

test('clean layout draws connected planar graphs, cut vertices, and isolates without intersections', () => {
  const grid: LayoutEdge[] = []
  for (let i = 0; i < 20; i++) {
    if (i % 5 < 4) grid.push([i, i + 1])
    if (i < 15) grid.push([i, i + 5])
  }
  const joined = k4.map(([a, b]): LayoutEdge => [a === 0 ? 0 : a + 3, b + 3])
  const cases: LayoutEdge[][] = [grid, [...k4, ...joined, [7, 8], [8, 9]]]
  for (const edges of cases) {
    const graph = graphWith(22, edges)
    const layout = createCleanLayout(graph)
    const points = graph.nodes.map(({ id }) => layout.positions.get(id)!)
    assert.deepEqual(layout.status, { kind: 'planar', crossings: 0 })
    assert.equal(new Set(points.map(({ x, y }) => `${x},${y}`)).size, graph.nodes.length)
    assert.equal(countCrossings(points, edges), 0)
    for (const [a, b] of edges) {
      assert.equal(points.some((point, i) => i !== a && i !== b && pointOnSegment(point, points[a], points[b])), false)
    }
  }
})

test('the fallback retains a nonplanar graph and minimizes crossings from a convex starting drawing', () => {
  const k33: LayoutEdge[] = [0, 1, 2].flatMap((a) => [3, 4, 5].map((b): LayoutEdge => [a, b]))
  const k5: LayoutEdge[] = [...k4, [0, 4], [1, 4], [2, 4], [3, 4]]
  for (const [size, edges] of [[6, k33], [5, k5]] as const) {
    const graph = graphWith(size, edges)
    const original = structuredClone(graph)
    const baseline = graph.nodes.map((_, i) => ({ x: Math.cos(i * 2 * Math.PI / size) * 150, y: Math.sin(i * 2 * Math.PI / size) * 150 }))
    const layout = createCleanLayout(graph, new Map(graph.nodes.map(({ id }, i) => [id, baseline[i]])))
    assert.equal(layout.status.kind, 'nonplanar')
    const points = graph.nodes.map(({ id }) => layout.positions.get(id)!)
    assert.equal(layout.status.crossings, countCrossings(points, edges))
    assert.ok(layout.status.crossings < countCrossings(baseline, edges))
    assert.deepEqual(graph, original)
  }
})

test('an empty graph has an empty planar drawing', () => {
  const layout = createCleanLayout(graphWith(0, []))
  assert.equal(layout.positions.size, 0)
  assert.deepEqual(layout.status, { kind: 'planar', crossings: 0 })
})
