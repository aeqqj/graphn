import assert from 'node:assert/strict'
import { test } from 'node:test'
import { demoGraph, type GraphModel } from '../src/graph/model/graph.ts'
import { buildDijkstraTimeline } from '../src/dijkstra/dijkstra.ts'
import { buildEdgeLookup, buildFloydWarshallTimeline, reconstructFloydPath } from '../src/floyd-warshall/floyd-warshall.ts'
import { lesMiserablesGraph } from '../src/graph/model/les-miserables.ts'

function graph(ids: string[], edges: [id: string, source: string, target: string, weight: number][]): GraphModel {
  return {
    nodes: ids.map((id) => ({ id, label: id, group: '', accent: '' })),
    edges: edges.map(([id, source, target, weight]) => ({ id, source, target, weight })),
  }
}

test('Floyd-Warshall relaxes pairs through intermediate pivots and reconstructs shortest paths', () => {
  const g = graph(['c', 'a', 'b', 'd'], [
    ['ab', 'a', 'b', 4],
    ['ac', 'a', 'c', 1],
    ['cb', 'c', 'b', 2],
    ['bd', 'b', 'd', 1],
    ['cd', 'c', 'd', 5],
  ])
  const frames = buildFloydWarshallTimeline(g)
  const done = frames.at(-1)!

  assert.equal(frames[0].phase, 'ready')
  assert.equal(done.phase, 'done')
  assert.equal(done.hasNegativeCycle, false)
  assert.deepEqual(done.nodeIds, ['a', 'b', 'c', 'd'])
  assert.deepEqual(done.distances, [
    [0, 3, 1, 4],
    [3, 0, 2, 1],
    [1, 2, 0, 3],
    [4, 1, 3, 0],
  ])

  // Earlier frames stay immutable via copy-on-write rows
  assert.equal(frames[0].distances[0][3], Infinity)
  assert.equal(frames[0].distances[0][1], 4)

  const lookup = buildEdgeLookup(g)
  assert.deepEqual(reconstructFloydPath(done, lookup, 'a', 'd'), {
    nodeIds: ['a', 'c', 'b', 'd'],
    edgeIds: ['ac', 'cb', 'bd'],
  })
  assert.deepEqual(reconstructFloydPath(done, lookup, 'd', 'a'), {
    nodeIds: ['d', 'b', 'c', 'a'],
    edgeIds: ['bd', 'cb', 'ac'],
  })
  assert.deepEqual(reconstructFloydPath(done, lookup, 'b', 'b'), {
    nodeIds: ['b'],
    edgeIds: [],
  })
})

test('Floyd-Warshall matches Dijkstra distances for every source on demoGraph', () => {
  const original = structuredClone(demoGraph)
  const frames = buildFloydWarshallTimeline(demoGraph)
  const done = frames.at(-1)!
  const lookup = buildEdgeLookup(demoGraph)

  assert.equal(done.hasNegativeCycle, false)
  for (let i = 0; i < done.nodeIds.length; i++) {
    const start = done.nodeIds[i]
    const dijkstraDone = buildDijkstraTimeline(demoGraph, start).at(-1)!
    for (let j = 0; j < done.nodeIds.length; j++) {
      const target = done.nodeIds[j]
      assert.equal(done.distances[i][j], dijkstraDone.distances[target])
      const path = reconstructFloydPath(done, lookup, start, target)
      assert.equal(path.nodeIds[0], start)
      assert.equal(path.nodeIds.at(-1), target)
      assert.equal(path.edgeIds.length, path.nodeIds.length - 1)
    }
  }
  assert.deepEqual(demoGraph, original)
})

test('Floyd-Warshall handles disconnected graphs, empty graphs, and zero-weight edges', () => {
  assert.deepEqual(buildFloydWarshallTimeline(graph([], [])), [])

  const disconnected = graph(['a', 'b', 'c', 'd'], [
    ['ab', 'a', 'b', 0],
    ['cd', 'c', 'd', 3],
  ])
  const done = buildFloydWarshallTimeline(disconnected).at(-1)!
  const lookup = buildEdgeLookup(disconnected)
  assert.equal(done.hasNegativeCycle, false)
  assert.equal(done.distances[0][1], 0)
  assert.equal(done.distances[0][2], Infinity)
  assert.deepEqual(reconstructFloydPath(done, lookup, 'a', 'd'), { nodeIds: [], edgeIds: [] })
})

test('Floyd-Warshall detects negative cycles and stops early', () => {
  const negative = graph(['a', 'b', 'c'], [
    ['ab', 'a', 'b', -2],
    ['bc', 'b', 'c', 3],
  ])
  const frames = buildFloydWarshallTimeline(negative)
  const done = frames.at(-1)!

  assert.equal(done.phase, 'done')
  assert.equal(done.hasNegativeCycle, true)
  assert.equal(done.pivotNodeId, 'a')
  assert.deepEqual(done.negativeCycleNodeIds, ['b'])
  assert.equal(done.distances[1][1], -4)

  const lookup = buildEdgeLookup(negative)
  assert.deepEqual(reconstructFloydPath(done, lookup, 'a', 'c'), { nodeIds: [], edgeIds: [] })
})

test('Floyd-Warshall runs efficiently on the 77-node Les Miserables preset', () => {
  const frames = buildFloydWarshallTimeline(lesMiserablesGraph)
  const done = frames.at(-1)!

  assert.equal(done.phase, 'done')
  assert.equal(done.hasNegativeCycle, false)
  assert.equal(done.nodeIds.length, 77)
  assert.ok(done.updatedCount > 0)
  assert.ok(frames.length < 5000)
})
