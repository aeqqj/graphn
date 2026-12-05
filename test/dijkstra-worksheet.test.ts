import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildSearchTimeline } from '../src/algorithms/graph-algorithms.ts'
import type { DijkstraPaperFrame } from '../src/algorithms/dijkstra-paper/dijkstra-paper.ts'
import { renameNode } from '../src/graph/model/graph-editing.ts'
import type { GraphModel } from '../src/graph/model/graph.ts'

const graph: GraphModel = {
  nodes: ['0', '1', '2', '3', '4', '5'].map((id) => ({ id, label: id, group: '', accent: '#000' })),
  edges: [
    { id: '01', source: '0', target: '1', weight: 10 },
    { id: '03', source: '0', target: '3', weight: 30 },
    { id: '04', source: '0', target: '4', weight: 100 },
    { id: '12', source: '1', target: '2', weight: 50 },
    { id: '32', source: '3', target: '2', weight: 20 },
    { id: '34', source: '3', target: '4', weight: 60 },
    { id: '24', source: '2', target: '4', weight: 10 },
    { id: '14', source: '1', target: '4', weight: 95 },
  ],
}

function paperFrames() {
  return buildSearchTimeline(graph, 'dijkstra-paper', '0').frames.filter((frame): frame is DijkstraPaperFrame => 'paperNodes' in frame)
}

test('Paper draws the source before adding one initial branch per other node', () => {
  const frames = paperFrames()
  assert.deepEqual(frames[0].visited, ['0'])
  assert.equal(frames[0].distances?.has('1'), false)
  assert.equal(frames[1].step.kind, 'initialize')
  assert.deepEqual([...frames[1].distances!], [['0', 0], ['1', 10], ['3', 30], ['4', 100]])
  assert.deepEqual(frames[0].paperNodes, [{ nodeId: '0', parent: null, distance: 0 }])
  assert.deepEqual(frames[1].paperNodes.slice(1), [10, Infinity, 30, 100, Infinity].map((distance, i) => (
    { nodeId: String(i + 1), parent: 0, distance }
  )))
})

test('Paper branches from the settled copy and keeps superseded estimates for Back', () => {
  const frames = paperFrames()
  assert.equal(frames[2].activeNodeId, '1')
  assert.deepEqual(frames[2].visited, ['0', '1'])
  assert.equal(frames[2].distances?.has('2'), false)
  assert.deepEqual(frames[3].step, { kind: 'compare', target: '2', edgeId: '12', weight: 50, base: 10, previous: Infinity, candidate: 60 })
  assert.equal(frames[3].distances?.get('2'), 60)
  assert.deepEqual(frames[4].step, { kind: 'compare', target: '4', edgeId: '14', weight: 95, base: 10, previous: 100, candidate: 105 })
  assert.equal(frames[4].distances?.get('4'), 100)
  assert.equal(frames[4].paperNodes.length, frames[3].paperNodes.length)
  assert.equal(frames[5].activeNodeId, '3')

  const final = frames.at(-1)!
  assert.deepEqual(final.visited, ['0', '1', '3', '2', '4'])
  assert.equal(final.distances?.get('4'), 60)
  assert.deepEqual(final.paperNodes.slice(6), [
    { nodeId: '2', parent: 1, distance: 60 },
    { nodeId: '2', parent: 3, distance: 50 },
    { nodeId: '4', parent: 3, distance: 90 },
    { nodeId: '4', parent: 7, distance: 60 },
  ])
  assert.equal(frames[3].paperNodes.length, 7)
})

test('renaming a node preserves Dijkstra and Dijkstra Paper timelines', () => {
  const renamed = renameNode(graph, '0', 'Start')
  assert.ok(renamed)
  assert.deepEqual(
    buildSearchTimeline(renamed, 'dijkstra', '0').frames,
    buildSearchTimeline(graph, 'dijkstra', '0').frames,
  )
  assert.deepEqual(
    buildSearchTimeline(renamed, 'dijkstra-paper', '0').frames,
    buildSearchTimeline(graph, 'dijkstra-paper', '0').frames,
  )
})
