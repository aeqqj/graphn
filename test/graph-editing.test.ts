import assert from 'node:assert/strict'
import { test } from 'node:test'
import { addEdge, addNode, deleteEdge, deleteNode, renameNode, setEdgeWeight } from '../src/graph/model/graph-editing.ts'
import { demoGraph } from '../src/graph/model/graph.ts'

test('adding nodes keeps existing IDs and assigns unique short labels', () => {
  const original = structuredClone(demoGraph)
  let graph = demoGraph
  for (let i = 0; i < 19; i++) graph = addNode(graph)

  assert.deepEqual(graph.nodes.slice(0, demoGraph.nodes.length), original.nodes)
  assert.equal(new Set(graph.nodes.map(({ id }) => id)).size, 27)
  assert.deepEqual(graph.nodes[8], { id: 'node-9', label: 'I', group: 'blue', accent: '#6e94b2' })
  assert.deepEqual(graph.nodes.slice(-2).map(({ label }) => label), ['Z', 'AA'])
  assert.equal(graph.edges, demoGraph.edges)
  assert.deepEqual(demoGraph, original)
})

test('adding a node skips occupied generated IDs and labels', () => {
  const graph = { nodes: [{ id: 'node-1', label: 'b', group: 'blue', accent: '#6e94b2' }], edges: [] }
  assert.deepEqual(addNode(graph).nodes[1], { id: 'node-3', label: 'C', group: 'blue', accent: '#6e94b2' })
})

test('adding an undirected edge accepts finite weights and rejects invalid edges', () => {
  const zero = addEdge(demoGraph, 'a', 'd', 0)
  assert.ok(zero)
  const negative = addEdge(zero, 'b', 'e', -2.5)
  assert.ok(negative)
  assert.deepEqual(negative.edges.slice(-2), [
    { id: 'edge-1', source: 'a', target: 'd', weight: 0 },
    { id: 'edge-2', source: 'b', target: 'e', weight: -2.5 },
  ])
  assert.equal(negative.nodes, demoGraph.nodes)
  assert.equal(demoGraph.edges.some(({ id }) => id === 'edge-1'), false)
  assert.equal(addEdge(zero, 'a', 'd', 1), null)
  assert.equal(addEdge(zero, 'd', 'a', 1), null)
  assert.equal(addEdge(demoGraph, 'a', 'a', 1), null)
  assert.equal(addEdge(demoGraph, 'missing', 'a', 1), null)
  assert.equal(addEdge(demoGraph, 'a', 'missing', 1), null)
  for (const weight of [NaN, Infinity, -Infinity]) {
    assert.equal(addEdge(demoGraph, 'a', 'd', weight), null)
  }
})

test('editing a weight preserves the edge ID, endpoints, and original graph', () => {
  const updated = setEdgeWeight(demoGraph, 'ab', -3)
  assert.ok(updated)
  assert.deepEqual(updated.edges[0], { ...demoGraph.edges[0], weight: -3 })
  assert.equal(updated.edges[1], demoGraph.edges[1])
  assert.equal(updated.nodes, demoGraph.nodes)
  assert.equal(demoGraph.edges[0].weight, 4)
  assert.equal(setEdgeWeight(demoGraph, 'missing', 0), null)
  assert.equal(setEdgeWeight(demoGraph, 'ab', Infinity), null)
})

test('renaming a node trims the label, preserves ID and edges, and rejects blank or unknown nodes', () => {
  const renamed = renameNode(demoGraph, 'a', '  Source  ')
  assert.ok(renamed)
  assert.deepEqual(renamed.nodes[0], { ...demoGraph.nodes[0], label: 'Source' })
  assert.equal(renamed.nodes[1], demoGraph.nodes[1])
  assert.equal(renamed.edges, demoGraph.edges)
  assert.equal(demoGraph.nodes[0].label, 'A')
  assert.equal(renameNode(demoGraph, 'a', 'A'), demoGraph)
  assert.equal(renameNode(demoGraph, 'a', '   '), null)
  assert.equal(renameNode(demoGraph, 'missing', 'Start'), null)
})

test('deleting a node removes incoming and outgoing edges; deleting an edge keeps both nodes', () => {
  const withoutNode = deleteNode(demoGraph, 'a')
  assert.ok(withoutNode)
  assert.deepEqual(withoutNode.nodes, demoGraph.nodes.slice(1))
  assert.deepEqual(withoutNode.edges, demoGraph.edges.slice(2, -1))
  assert.equal(deleteNode(demoGraph, 'missing'), null)

  const withoutEdge = deleteEdge(demoGraph, 'ab')
  assert.ok(withoutEdge)
  assert.equal(withoutEdge.nodes, demoGraph.nodes)
  assert.deepEqual(withoutEdge.edges, demoGraph.edges.slice(1))
  assert.equal(deleteEdge(demoGraph, 'missing'), null)
  assert.equal(demoGraph.nodes[0].id, 'a')
  assert.equal(demoGraph.edges[0].id, 'ab')
})
