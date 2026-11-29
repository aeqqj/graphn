import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { GraphModel } from '../src/graph/model/graph.ts'
import { buildMstTimeline } from '../src/algorithms/mst/mst.ts'

function graph(ids: string[], edges: [id: string, source: string, target: string, weight: number][]): GraphModel {
  return {
    nodes: ids.map((id) => ({ id, label: id, group: '', accent: '' })),
    edges: edges.map(([id, source, target, weight]) => ({ id, source, target, weight })),
  }
}

const triangle = graph(['c', 'a', 'b'], [
  ['ac', 'a', 'c', 3], ['bc', 'b', 'c', 0], ['ab', 'a', 'b', -2],
])

test('Kruskal stops immediately after accepting the final tree edge', () => {
  const frames = buildMstTimeline(triangle, 'kruskal')
  assert.deepEqual(frames.map(({ phase, edgeId }) => [phase, edgeId]), [
    ['ready', null], ['consider', 'ab'], ['accept', 'ab'],
    ['consider', 'bc'], ['accept', 'bc'], ['done', null],
  ])
  assert.deepEqual(frames[0], {
    phase: 'ready', edgeId: null, acceptedEdgeIds: [], totalWeight: 0,
    components: [['a'], ['b'], ['c']], visitedNodeIds: [], frontierNodeIds: [],
  })
  assert.deepEqual(frames[2].components, [['a', 'b'], ['c']])
  assert.deepEqual(frames[3].acceptedEdgeIds, ['ab'])
  assert.ok(frames.every((frame) => !('primComparisons' in frame)))
  assert.deepEqual(frames[5], {
    phase: 'done', edgeId: null, acceptedEdgeIds: ['ab', 'bc'], totalWeight: -2,
    components: [['a', 'b', 'c']], visitedNodeIds: [], frontierNodeIds: [],
  })
})

test('Kruskal still rejects cycles encountered before the tree is complete', () => {
  const model = graph(['a', 'b', 'c', 'd'], [
    ['ab', 'a', 'b', 1], ['bc', 'b', 'c', 2], ['ac', 'a', 'c', 3], ['cd', 'c', 'd', 4],
  ])
  const frames = buildMstTimeline(model, 'kruskal')
  const rejected = frames.findIndex(({ phase }) => phase === 'reject')
  assert.deepEqual(frames[rejected], { ...frames[rejected - 1], phase: 'reject' })
  assert.equal(frames[rejected].edgeId, 'ac')
  assert.deepEqual(frames.at(-1)?.acceptedEdgeIds, ['ab', 'bc', 'cd'])
})

test('Prim scans crossing edges in input order and snapshots the unvisited frontier', () => {
  const frames = buildMstTimeline(triangle, 'prim', 'c')
  assert.deepEqual(frames.map(({ phase, edgeId }) => [phase, edgeId]), [
    ['ready', null], ['consider', 'bc'], ['accept', 'bc'],
    ['consider', 'ab'], ['accept', 'ab'], ['done', null],
  ])
  assert.deepEqual(frames[0].visitedNodeIds, ['c'])
  assert.deepEqual(frames[0].frontierNodeIds, ['a', 'b'])
  assert.deepEqual(frames[1], {
    ...frames[0], phase: 'consider', edgeId: 'bc',
    primComparisons: [{ edgeId: 'ac', bestEdgeId: 'ac' }, { edgeId: 'bc', bestEdgeId: 'bc' }],
  })
  assert.deepEqual(frames[3].primComparisons, [
    { edgeId: 'ac', bestEdgeId: 'ac' }, { edgeId: 'ab', bestEdgeId: 'ab' },
  ])
  assert.ok(frames.every((frame) => ('primComparisons' in frame) === (frame.phase === 'consider')))
  assert.deepEqual(frames[2], {
    phase: 'accept', edgeId: 'bc', acceptedEdgeIds: ['bc'], totalWeight: 0,
    components: [['a'], ['b', 'c']], visitedNodeIds: ['b', 'c'], frontierNodeIds: ['a'], componentRootIds: ['c'],
  })
  assert.deepEqual(frames[5], {
    phase: 'done', edgeId: null, acceptedEdgeIds: ['bc', 'ab'], totalWeight: -2,
    components: [['a', 'b', 'c']], visitedNodeIds: ['a', 'b', 'c'], frontierNodeIds: [], componentRootIds: ['c'],
  })
})

test('both algorithms span disconnected graphs; Prim explicitly starts each component', () => {
  const disconnected = graph(['e', 'd', 'c', 'b', 'a'], [
    ['ab', 'a', 'b', 3], ['cd', 'c', 'd', -1],
  ])
  const kruskal = buildMstTimeline(disconnected, 'kruskal').at(-1)
  assert.deepEqual(kruskal?.acceptedEdgeIds, ['cd', 'ab'])
  assert.deepEqual(kruskal?.components, [['a', 'b'], ['c', 'd'], ['e']])
  assert.equal(kruskal?.totalWeight, 2)

  for (const startId of ['b', 'e']) {
    const frames = buildMstTimeline(disconnected, 'prim', startId)
    const prim = frames.at(-1)!
    assert.equal(prim.totalWeight, kruskal?.totalWeight)
    assert.deepEqual(prim.acceptedEdgeIds, ['ab', 'cd'])
    assert.deepEqual(prim.components, kruskal?.components)
    assert.deepEqual(prim.visitedNodeIds, ['a', 'b', 'c', 'd', 'e'])
    assert.deepEqual(prim.frontierNodeIds, [])
    assert.deepEqual(prim.componentRootIds, startId === 'b' ? ['b', 'c', 'e'] : ['e', 'a', 'c'])
    const restarts = frames.filter(({ phase }) => phase === 'start-component')
    assert.equal(restarts.length, 2)
    for (const restart of restarts) {
      const before = frames[frames.indexOf(restart) - 1]
      assert.equal(restart.edgeId, null)
      assert.deepEqual(restart.acceptedEdgeIds, before.acceptedEdgeIds)
      assert.equal(restart.totalWeight, before.totalWeight)
      assert.equal(restart.visitedNodeIds.length, before.visitedNodeIds.length + 1)
    }
    assert.deepEqual(frames[0].componentRootIds, [startId])
  }
  assert.deepEqual(buildMstTimeline(disconnected, 'prim'), [])
  assert.deepEqual(buildMstTimeline(disconnected, 'prim', 'missing'), [])
})

test('both algorithms break equal-weight ties by edge ID without mutating the graph or earlier snapshots', () => {
  const tied = graph(['c', 'b', 'a'], [
    ['z', 'a', 'b', 1], ['m', 'b', 'c', 1], ['a', 'c', 'a', 1],
  ])
  const original = structuredClone(tied)
  const reversed = { nodes: [...tied.nodes].reverse(), edges: [...tied.edges].reverse() }
  for (const algorithm of ['kruskal', 'prim'] as const) {
    const frames = buildMstTimeline(tied, algorithm, 'c')
    const reversedFrames = buildMstTimeline(reversed, algorithm, 'c')
    if (algorithm === 'prim') {
      assert.deepEqual(frames[1].primComparisons, [
        { edgeId: 'm', bestEdgeId: 'm' }, { edgeId: 'a', bestEdgeId: 'a' },
      ])
      assert.deepEqual(reversedFrames[1].primComparisons, [
        { edgeId: 'a', bestEdgeId: 'a' }, { edgeId: 'm', bestEdgeId: 'a' },
      ])
      assert.deepEqual(
        frames.map(({ primComparisons: _, ...frame }) => frame),
        reversedFrames.map(({ primComparisons: _, ...frame }) => frame),
      )
    } else {
      assert.deepEqual(frames, reversedFrames)
    }
    assert.deepEqual(frames.at(-1)?.acceptedEdgeIds, ['a', 'm'])
    assert.deepEqual(frames[0].acceptedEdgeIds, [])
    assert.deepEqual(frames[0].components, [['a'], ['b'], ['c']])
    assert.deepEqual(frames[2].acceptedEdgeIds, ['a'])
    assert.deepEqual(frames[2].components, [['a', 'c'], ['b']])
  }
  assert.deepEqual(tied, original)
})

test('edgeless graphs visit every isolated node without adding edges', () => {
  const model = graph(['c', 'a', 'b'], [])
  const frames = buildMstTimeline(model, 'prim', 'c')
  assert.deepEqual(frames.map(({ phase }) => phase), ['ready', 'start-component', 'start-component', 'done'])
  assert.deepEqual(frames.at(-1)?.componentRootIds, ['c', 'a', 'b'])
  assert.deepEqual(frames.at(-1)?.visitedNodeIds, ['a', 'b', 'c'])
  assert.ok(frames.every(({ totalWeight, acceptedEdgeIds }) => totalWeight === 0 && !acceptedEdgeIds.length))
  for (const algorithm of ['kruskal', 'prim'] as const) {
    assert.deepEqual(buildMstTimeline(graph(['a'], []), algorithm, 'a').map(({ phase }) => phase), ['ready', 'done'])
  }
})
