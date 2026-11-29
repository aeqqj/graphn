import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildFloydWarshallTimeline, buildSearchTimeline } from '../src/algorithms/graph-algorithms.ts'
import type { GraphModel } from '../src/graph/model/graph.ts'

const graph: GraphModel = {
  nodes: ['A', 'B', 'C', 'D', 'E', 'F'].map((id) => ({ id, label: id, group: '', accent: '#000000' })),
  edges: [
    { id: 'ab', source: 'A', target: 'B', weight: 8 },
    { id: 'ac', source: 'A', target: 'C', weight: 2 },
    { id: 'bd', source: 'B', target: 'D', weight: 3 },
    { id: 'cb', source: 'C', target: 'B', weight: 1 },
    { id: 'ef', source: 'E', target: 'F', weight: 0 },
  ],
}

test('BFS visits one level at a time and keeps the first parent', () => {
  const { frames } = buildSearchTimeline(graph, 'bfs', 'A')
  assert.deepEqual(frames[1].frontier, ['B', 'C'])
  assert.deepEqual(frames.at(-1)?.visited, ['A', 'B', 'C', 'D'])
  assert.equal(frames.at(-1)?.parents.get('B')?.edgeId, 'ab')
  assert.equal(frames.at(-1)?.complete, true)
})

test('DFS follows a branch and tracks its stack without revisiting nodes', () => {
  const { frames } = buildSearchTimeline(graph, 'dfs', 'A')
  assert.deepEqual(frames[3].frontier, ['A', 'B', 'D'])
  assert.deepEqual(frames.at(-1)?.visited, ['A', 'B', 'D', 'C'])
  assert.equal(frames.at(-1)?.parents.get('C')?.edgeId, 'cb')
  assert.deepEqual(buildSearchTimeline(graph, 'dfs', null).frames, [])
})

test('Dijkstra settles by cost, updates tentative parents, and leaves unreachable distances unset', () => {
  const { frames } = buildSearchTimeline(graph, 'dijkstra', 'A')
  assert.equal(frames[1].distances?.get('B'), 8)
  assert.equal(frames[2].distances?.get('B'), 3)
  const result = frames.at(-1)
  assert.deepEqual(result?.visited, ['A', 'C', 'B', 'D'])
  assert.equal(result?.parents.get('B')?.edgeId, 'cb')
  assert.equal(result?.distances?.get('D'), 6)
  assert.equal(result?.distances?.has('E'), false)
  assert.equal(buildSearchTimeline(graph, 'dijkstra', 'E').frames.at(-1)?.distances?.get('F'), 0)

  const negativeGraph = { ...graph, edges: [{ ...graph.edges[0], weight: -1 }] }
  const failed = buildSearchTimeline(negativeGraph, 'dijkstra', 'E')
  assert.match(failed.error ?? '', /nonnegative/)
  assert.deepEqual(failed.frames, [])
})

test('Floyd–Warshall starts with direct edges and finds all-pairs distances', () => {
  const frames = buildFloydWarshallTimeline(graph)
  assert.equal(frames[0].distances[0][1], 8)
  assert.equal(frames[0].distances[0][3], Infinity)
  assert.equal(frames[3].through, 2)
  assert.equal(frames[3].distances[0][1], 3)
  const final = frames.at(-1)
  assert.equal(final?.distances[0][3], 6)
  assert.equal(final?.distances[3][0], 6)
  assert.equal(final?.distances[4][5], 0)
  assert.equal(final?.distances[0][5], Infinity)
  assert.equal(final?.negativeCycle, false)
  assert.deepEqual(buildFloydWarshallTimeline({ nodes: [], edges: [] }), [])
})

test('Floyd–Warshall marks only pairs that can pass through a negative cycle', () => {
  const negativeGraph = { ...graph, edges: graph.edges.map((edge) => edge.id === 'ef' ? { ...edge, weight: -2 } : edge) }
  const frame = buildFloydWarshallTimeline(negativeGraph).at(-1)
  assert.equal(frame?.negativeCycle, true)
  assert.equal(frame?.distances[4][5], -Infinity)
  assert.equal(frame?.distances[5][5], -Infinity)
  assert.equal(frame?.distances[0][5], Infinity)
  assert.equal(frame?.distances[0][3], 6)
})
