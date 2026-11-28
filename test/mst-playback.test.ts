import assert from 'node:assert/strict'
import { test } from 'node:test'
import { demoGraph } from '../src/graph.ts'
import { buildMstTimeline } from '../src/mst.ts'
import { buildMstPlayback } from '../src/mst-playback.ts'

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
