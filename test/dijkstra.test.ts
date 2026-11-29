import assert from 'node:assert/strict'
import { test } from 'node:test'
import { demoGraph, type GraphModel } from '../src/graph/model/graph.ts'
import { buildDijkstraTimeline, formatDistance, hasNegativeWeights } from '../src/dijkstra/dijkstra.ts'

function graph(ids: string[], edges: [id: string, source: string, target: string, weight: number][]): GraphModel {
  return {
    nodes: ids.map((id) => ({ id, label: id, group: '', accent: '' })),
    edges: edges.map(([id, source, target, weight]) => ({ id, source, target, weight })),
  }
}

test('Dijkstra relaxes edges, improves tentative distances, and skips non-improving edges', () => {
  const g = graph(['a', 'b', 'c', 'd'], [
    ['ab', 'a', 'b', 4],
    ['ac', 'a', 'c', 1],
    ['cb', 'c', 'b', 2],
    ['bd', 'b', 'd', 1],
    ['cd', 'c', 'd', 5],
  ])
  const frames = buildDijkstraTimeline(g, 'a')

  assert.deepEqual(
    frames.map(({ phase, currentNodeId, targetNodeId, edgeId, improved }) => [phase, currentNodeId, targetNodeId, edgeId, improved]),
    [
      ['ready', null, null, null, false],
      ['select', 'a', null, null, false],
      ['relax', 'a', 'b', 'ab', true],
      ['relax', 'a', 'c', 'ac', true],
      ['select', 'c', null, 'ac', false],
      ['relax', 'c', 'b', 'cb', true],
      ['relax', 'c', 'd', 'cd', true],
      ['select', 'b', null, 'cb', false],
      ['relax', 'b', 'd', 'bd', true],
      ['select', 'd', null, 'bd', false],
      ['done', null, null, null, false],
    ],
  )

  const done = frames.at(-1)!
  assert.deepEqual(done.distances, { a: 0, b: 3, c: 1, d: 4 })
  assert.deepEqual(done.predecessors, { a: null, b: 'c', c: 'a', d: 'b' })
  assert.deepEqual(done.settledNodeIds, ['a', 'c', 'b', 'd'])
  assert.deepEqual(done.settledEdgeIds, ['ac', 'cb', 'bd'])
  assert.equal(done.treeWeight, 4)
  assert.deepEqual(done.frontierNodeIds, [])

  // Verify non-improving relaxation is recorded with improved: false
  const nonImproving = graph(['a', 'b', 'c'], [
    ['ab', 'a', 'b', 1],
    ['ac', 'a', 'c', 2],
    ['bc', 'b', 'c', 5],
  ])
  const relaxFrames = buildDijkstraTimeline(nonImproving, 'a').filter((f) => f.phase === 'relax')
  const skipped = relaxFrames.find((f) => f.edgeId === 'bc')!
  assert.equal(skipped.improved, false)
  assert.equal(skipped.candidateDistance, 6)
  assert.equal(skipped.previousDistance, 2)
  assert.equal(skipped.distances.c, 2)
})

test('Dijkstra stops early when a target node is settled and reconstructs the shortest path', () => {
  const frames = buildDijkstraTimeline(demoGraph, 'a', 'c')
  const done = frames.at(-1)!

  assert.equal(done.distances.c, 6)
  assert.deepEqual(done.shortestPathNodeIds, ['a', 'b', 'c'])
  assert.deepEqual(done.shortestPathEdgeIds, ['ab', 'bc'])
  // Nodes farther than c (dist 6) should not be settled
  assert.ok(!done.settledNodeIds.includes('d'))
  assert.ok(!done.settledNodeIds.includes('e'))
  assert.ok(!done.settledNodeIds.includes('f'))
  assert.ok(!done.settledNodeIds.includes('g'))

  // Start === goal settles immediately
  const trivial = buildDijkstraTimeline(demoGraph, 'a', 'a')
  assert.deepEqual(trivial.map(({ phase }) => phase), ['ready', 'select', 'done'])
  assert.deepEqual(trivial.at(-1)?.shortestPathNodeIds, ['a'])
  assert.deepEqual(trivial.at(-1)?.shortestPathEdgeIds, [])
})

test('Dijkstra computes full shortest paths on demoGraph without mutating input or earlier frames', () => {
  const original = structuredClone(demoGraph)
  const frames = buildDijkstraTimeline(demoGraph, 'a')
  const done = frames.at(-1)!

  assert.deepEqual(done.distances, { a: 0, b: 4, c: 6, d: 9, e: 11, f: 10, g: 7, h: 5 })
  assert.deepEqual(done.settledNodeIds, ['a', 'b', 'h', 'c', 'g', 'd', 'f', 'e'])
  assert.equal(frames[0].distances.b, Infinity)
  assert.deepEqual(frames[0].settledNodeIds, [])
  assert.deepEqual(demoGraph, original)
})

test('Dijkstra handles disconnected graphs, zero weights, negative weights, and invalid starts', () => {
  const disconnected = graph(['a', 'b', 'c', 'd'], [
    ['ab', 'a', 'b', 0],
    ['cd', 'c', 'd', 3],
  ])
  assert.equal(hasNegativeWeights(disconnected), false)
  const frames = buildDijkstraTimeline(disconnected, 'a', 'd')
  const done = frames.at(-1)!
  assert.deepEqual(done.distances, { a: 0, b: 0, c: Infinity, d: Infinity })
  assert.deepEqual(done.settledNodeIds, ['a', 'b'])
  assert.deepEqual(done.shortestPathNodeIds, [])
  assert.deepEqual(done.shortestPathEdgeIds, [])

  const negative = graph(['a', 'b'], [['ab', 'a', 'b', -1]])
  assert.equal(hasNegativeWeights(negative), true)
  assert.deepEqual(buildDijkstraTimeline(negative, 'a'), [])
  assert.deepEqual(buildDijkstraTimeline(disconnected), [])
  assert.deepEqual(buildDijkstraTimeline(disconnected, 'missing'), [])

  assert.equal(formatDistance(0), '0')
  assert.equal(formatDistance(12), '12')
  assert.equal(formatDistance(Infinity), '∞')
})

test('Dijkstra breaks equal-distance ties deterministically by node ID', () => {
  const diamond = graph(['s', 'z', 'a'], [
    ['sz', 's', 'z', 2],
    ['sa', 's', 'a', 2],
  ])
  const done = buildDijkstraTimeline(diamond, 's').at(-1)!
  assert.deepEqual(done.settledNodeIds, ['s', 'a', 'z'])
})
