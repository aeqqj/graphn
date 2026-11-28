import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { GraphModel } from '../src/graph.ts'
import { buildMstTimeline } from '../src/mst.ts'

function graph(ids: string[], edges: [id: string, source: string, target: string, weight: number][]): GraphModel {
  return {
    nodes: ids.map((id) => ({ id, label: id, group: '', accent: '' })),
    edges: edges.map(([id, source, target, weight]) => ({ id, source, target, weight })),
  }
}

const triangle = graph(['c', 'a', 'b'], [
  ['ac', 'a', 'c', 3], ['bc', 'b', 'c', 0], ['ab', 'a', 'b', -2],
])

test('Kruskal considers edges in weight order and rejects a cycle without updating the forest', () => {
  const frames = buildMstTimeline(triangle, 'kruskal')
  assert.deepEqual(frames.map(({ phase, edgeId }) => [phase, edgeId]), [
    ['ready', null], ['consider', 'ab'], ['accept', 'ab'],
    ['consider', 'bc'], ['accept', 'bc'], ['consider', 'ac'], ['reject', 'ac'], ['done', null],
  ])
  assert.deepEqual(frames[0], {
    phase: 'ready', edgeId: null, acceptedEdgeIds: [], totalWeight: 0,
    components: [['a'], ['b'], ['c']], visitedNodeIds: [], frontierNodeIds: [],
  })
  assert.deepEqual(frames[2].components, [['a', 'b'], ['c']])
  assert.deepEqual(frames[3].acceptedEdgeIds, ['ab'])
  assert.ok(frames.every((frame) => !('primComparisons' in frame)))
  assert.deepEqual(frames[6], { ...frames[5], phase: 'reject' })
  assert.deepEqual(frames[7], {
    phase: 'done', edgeId: null, acceptedEdgeIds: ['ab', 'bc'], totalWeight: -2,
    components: [['a', 'b', 'c']], visitedNodeIds: [], frontierNodeIds: [],
  })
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
    components: [['a'], ['b', 'c']], visitedNodeIds: ['b', 'c'], frontierNodeIds: ['a'],
  })
  assert.deepEqual(frames[5], {
    phase: 'done', edgeId: null, acceptedEdgeIds: ['bc', 'ab'], totalWeight: -2,
    components: [['a', 'b', 'c']], visitedNodeIds: ['a', 'b', 'c'], frontierNodeIds: [],
  })
})

test('Kruskal spans disconnected components; Prim stops at its chosen component', () => {
  const disconnected = graph(['e', 'd', 'c', 'b', 'a'], [
    ['ab', 'a', 'b', 3], ['cd', 'c', 'd', -1],
  ])
  const kruskal = buildMstTimeline(disconnected, 'kruskal').at(-1)
  assert.deepEqual(kruskal?.acceptedEdgeIds, ['cd', 'ab'])
  assert.deepEqual(kruskal?.components, [['a', 'b'], ['c', 'd'], ['e']])
  assert.equal(kruskal?.totalWeight, 2)

  const prim = buildMstTimeline(disconnected, 'prim', 'b').at(-1)
  assert.deepEqual(prim?.acceptedEdgeIds, ['ab'])
  assert.deepEqual(prim?.components, [['a', 'b'], ['c'], ['d'], ['e']])
  assert.deepEqual(prim?.visitedNodeIds, ['a', 'b'])
  assert.deepEqual(prim?.frontierNodeIds, [])

  const isolated = buildMstTimeline(disconnected, 'prim', 'e')
  assert.deepEqual(isolated.map(({ phase }) => phase), ['ready', 'done'])
  assert.deepEqual(isolated[1].visitedNodeIds, ['e'])
  assert.deepEqual(isolated[1].components, [['a'], ['b'], ['c'], ['d'], ['e']])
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
