import assert from 'node:assert/strict'
import { test } from 'node:test'
import { demoGraph } from '../src/graph/model/graph.ts'
import { buildMstTimeline } from '../src/algorithms/mst/mst.ts'
import { buildMstPlayback } from '../src/algorithms/mst/mst-playback.ts'

test('Prim plays each check, the winner, then acceptance without changing the tree during checks', () => {
  const frames = buildMstTimeline(demoGraph, 'prim', 'a')
  const playback = buildMstPlayback(frames)

  assert.deepEqual(playback.slice(0, 7), [
    { frameIndex: 0 },
    { frameIndex: 1, primComparison: { edgeId: 'ab', bestEdgeId: 'ab' } },
    { frameIndex: 1, primComparison: { edgeId: 'ac', bestEdgeId: 'ab' } },
    { frameIndex: 1, primComparison: { edgeId: 'ha', bestEdgeId: 'ab' } },
    { frameIndex: 1 },
    { frameIndex: 2 },
    { frameIndex: 3, primComparison: { edgeId: 'ac', bestEdgeId: 'ac' } },
  ])
  assert.deepEqual(playback.slice(1, 7).map(({ frameIndex }) => frames[frameIndex].acceptedEdgeIds), [
    [], [], [], [], ['ab'], ['ab'],
  ])
})

test('Kruskal keeps one playback position per engine frame', () => {
  const frames = buildMstTimeline(demoGraph, 'kruskal')
  assert.deepEqual(buildMstPlayback(frames), frames.map((_, frameIndex) => ({ frameIndex })))
  assert.deepEqual(buildMstPlayback([]), [])
})

test('Prim component restarts are explicit playback steps without a candidate or added edge', () => {
  const graph = { ...demoGraph, edges: [] }
  const frames = buildMstTimeline(graph, 'prim', graph.nodes[0].id)
  const playback = buildMstPlayback(frames)
  assert.equal(playback.length, graph.nodes.length + 1)
  for (const step of playback.filter(({ frameIndex }) => frames[frameIndex].phase === 'start-component')) {
    assert.equal(step.primComparison, undefined)
    assert.equal(frames[step.frameIndex].edgeId, null)
    assert.deepEqual(frames[step.frameIndex].acceptedEdgeIds, [])
  }
})
