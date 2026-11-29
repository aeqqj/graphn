import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildFloydWarshallTimeline } from '../src/algorithms/floyd-warshall/floyd-warshall.ts'
import { buildSearchTimeline } from '../src/algorithms/graph-algorithms.ts'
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
  const { frameAt, lastIndex } = buildFloydWarshallTimeline(graph)
  assert.equal(typeof frameAt, 'function')
  assert.equal(frameAt(0)?.distances[0][1], 8)
  assert.equal(frameAt(0)?.distances[0][3], Infinity)
  const final = frameAt(lastIndex)
  assert.equal(final?.distances[0][3], 6)
  assert.equal(final?.distances[3][0], 6)
  assert.equal(final?.distances[4][5], 0)
  assert.equal(final?.distances[0][5], Infinity)
  assert.equal(final?.negativeCycle, false)
  const empty = buildFloydWarshallTimeline({ nodes: [], edges: [] })
  assert.equal(empty.lastIndex, -1)
  assert.equal(empty.frameAt(0), undefined)
})

test('Floyd–Warshall steps change only the cell being compared and can be replayed backward', () => {
  const { frameAt, lastIndex } = buildFloydWarshallTimeline(graph)
  assert.equal(lastIndex, 217)

  // Pass via C, row A, column B. The reverse pair has its own later step.
  const improved = frameAt(74)
  assert.equal(improved?.through, 2)
  assert.deepEqual(improved?.comparison, { from: 0, to: 1, previous: 8, firstLeg: 2, secondLeg: 1, candidate: 3, outcome: 'improved' })
  assert.equal(improved?.distances[0][1], 3)
  assert.equal(improved?.distances[1][0], 8)
  assert.equal(frameAt(79)?.distances[1][0], 3)
  assert.equal(frameAt(73)?.distances[0][1], 8)
  assert.equal(improved?.distances[1][0], 8)
})

test('Floyd–Warshall explains ties, longer routes, and unreachable routes without changing their cells', () => {
  const { frameAt } = buildFloydWarshallTimeline(graph)
  assert.equal(typeof frameAt, 'function')
  assert.equal(frameAt(1)?.comparison?.outcome, 'unchanged') // A → A via A: 0 + 0 = 0
  assert.equal(frameAt(9)?.comparison?.outcome, 'unchanged') // B → C via A: 8 + 2 > 1 (step 9 is B → C)
  assert.equal(frameAt(9)?.distances[1][2], 1)
  assert.deepEqual(frameAt(4)?.comparison, { from: 0, to: 3, previous: Infinity, firstLeg: 0, secondLeg: Infinity, candidate: Infinity, outcome: 'unreachable' })
  assert.equal(frameAt(4)?.distances[0][3], Infinity)
})

test('Floyd–Warshall marks only pairs that can pass through a negative cycle', () => {
  const negativeGraph = { ...graph, edges: graph.edges.map((edge) => edge.id === 'ef' ? { ...edge, weight: -2 } : edge) }
  const { frameAt, lastIndex } = buildFloydWarshallTimeline(negativeGraph)
  const frame = frameAt(lastIndex)
  assert.equal(frame?.negativeCycle, true)
  assert.equal(frame?.distances[4][5], -Infinity)
  assert.equal(frame?.distances[5][5], -Infinity)
  assert.equal(frame?.distances[0][5], Infinity)
  assert.equal(frame?.distances[0][3], 6)
})
