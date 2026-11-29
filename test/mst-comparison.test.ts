import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { GraphModel } from '../src/graph/model/graph.ts'
import { getMstComparison } from '../src/algorithms/mst/mst-comparison.ts'
import { buildMstTimeline } from '../src/algorithms/mst/mst.ts'

function graph(ids: string[], edges: [id: string, source: string, target: string, weight: number][]): GraphModel {
  return {
    nodes: ids.map((id) => ({ id, label: id, group: '', accent: '' })),
    edges: edges.map(([id, source, target, weight]) => ({ id, source, target, weight })),
  }
}

const statuses = (rows: ReturnType<typeof getMstComparison>) => rows.map(({ edgeId, status }) => [edgeId, status])

test('Prim compares all edges against the frontier at selection, including on the accept frame', () => {
  const model = graph(['a', 'b', 'c', 'd', 'e'], [
    ['ac', 'a', 'c', 4], ['de', 'd', 'e', -2], ['bc', 'b', 'c', 0], ['ab', 'a', 'b', 2],
  ])
  const frames = buildMstTimeline(model, 'prim', 'a')
  const first = getMstComparison(model, 'prim', frames, 1)
  assert.deepEqual(statuses(first), [
    ['de', 'unreached'], ['bc', 'unreached'], ['ab', 'current'], ['ac', 'eligible'],
  ])
  assert.deepEqual(first[2], {
    edgeId: 'ab', sourceId: 'a', targetId: 'b', weight: 2, status: 'current',
    reason: 'First edge crossing from the tree to an unreached node by weight (ties by edge ID).',
  })
  assert.match(first[3].reason, /heavier/i)
  assert.deepEqual(getMstComparison(model, 'prim', frames, 2), first)
  assert.deepEqual(statuses(getMstComparison(model, 'prim', frames, 3)), [
    ['de', 'unreached'], ['bc', 'current'], ['ab', 'accepted'], ['ac', 'eligible'],
  ])
  assert.equal(frames[5].phase, 'start-component')
  assert.deepEqual(statuses(getMstComparison(model, 'prim', frames, 5)), [
    ['de', 'eligible'], ['bc', 'accepted'], ['ab', 'accepted'], ['ac', 'in-tree'],
  ])
})

test('Kruskal uses engine ID tie order and distinguishes cycle candidates from earlier rejections', () => {
  const model = graph(['a', 'b', 'c', 'd'], [
    ['z', 'a', 'c', 1], ['a', 'b', 'c', 1], ['A', 'a', 'b', 1], ['cd', 'c', 'd', 2],
  ])
  const frames = buildMstTimeline(model, 'kruskal')
  const acceptFirst = getMstComparison(model, 'kruskal', frames, 2)
  assert.deepEqual(statuses(acceptFirst), [['A', 'current'], ['a', 'eligible'], ['z', 'eligible'], ['cd', 'eligible']])
  assert.match(acceptFirst[0].reason, /joins two components/)
  assert.match(acceptFirst[1].reason, /edge ID sorts later/)
  assert.equal(getMstComparison(model, 'kruskal', frames, 4)[2].status, 'eligible')
  for (const index of [5, 6]) {
    const rows = getMstComparison(model, 'kruskal', frames, index)
    assert.deepEqual(statuses(rows), [['A', 'accepted'], ['a', 'accepted'], ['z', 'current'], ['cd', 'eligible']])
    assert.match(rows[2].reason, /create a cycle/)
  }
  assert.equal(getMstComparison(model, 'kruskal', frames, 7)[2].status, 'rejected')

  const parallel = graph(['a', 'b', 'c'], [['ab', 'a', 'b', 1], ['ab2', 'a', 'b', 3], ['bc', 'b', 'c', 2]])
  const parallelFrames = buildMstTimeline(parallel, 'kruskal')
  assert.equal(getMstComparison(parallel, 'kruskal', parallelFrames, 3)[2].status, 'same-component')
})

test('Prim comparison follows the edge under review and the best edge observed so far', () => {
  const model = graph(['a', 'b', 'c', 'd'], [['ac', 'a', 'c', 4], ['ad', 'a', 'd', 7], ['ab', 'a', 'b', 2]])
  const frames = buildMstTimeline(model, 'prim', 'a')
  const [first, second, third] = frames[1].primComparisons!
  assert.deepEqual(statuses(getMstComparison(model, 'prim', frames, 1, first)), [
    ['ab', 'eligible'], ['ac', 'current'], ['ad', 'eligible'],
  ])
  const rows = getMstComparison(model, 'prim', frames, 1, second)
  assert.deepEqual(statuses(rows), [['ab', 'eligible'], ['ac', 'best'], ['ad', 'current']])
  assert.match(rows[2].reason, /does not beat/)
  assert.deepEqual(statuses(getMstComparison(model, 'prim', frames, 1, third)), [
    ['ab', 'current'], ['ac', 'eligible'], ['ad', 'eligible'],
  ])
})

test('missing frames still show graph edges without changing input order', () => {
  const model = graph(['a', 'b', 'c'], [['ab', 'a', 'b', 4], ['bc', 'b', 'c', -1]])
  assert.deepEqual(statuses(getMstComparison(model, 'prim', [], 0)), [['bc', 'unreached'], ['ab', 'unreached']])
  const frames = buildMstTimeline(model, 'kruskal')
  assert.deepEqual(statuses(getMstComparison(model, 'kruskal', frames, frames.length)), [['bc', 'eligible'], ['ab', 'eligible']])
  assert.deepEqual(model.edges.map(({ id }) => id), ['ab', 'bc'])
  assert.deepEqual(getMstComparison(graph([], []), 'kruskal', [], 0), [])
})
