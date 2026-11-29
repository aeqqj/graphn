import assert from 'node:assert/strict'
import { test } from 'node:test'
import { GROUP_COLORS } from '../src/graph/graph-colors.ts'
import type { GraphEdge } from '../src/graph/model/graph.ts'
import { TREE_LINK_LENGTH, updateTreeData, type TreeData } from '../src/algorithms/mst/mst-tree-data.ts'

const nodes = new Map(['a', 'b', 'c', 'd', 'e'].map((id) => [id, { id, label: id, group: '', accent: '' }]))
const edge = (source: string, target: string): GraphEdge => ({ id: source + target, source, target, weight: 1 })
const distance = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y)
const empty: TreeData = { nodes: [], links: [] }

test('Prim keeps its root and seeds a new endpoint beside the already positioned endpoint', () => {
  const ready = updateTreeData(nodes, [], 'b', empty)
  assert.deepEqual(ready.nodes.map(({ id }) => id), ['b'])
  const root = ready.nodes[0]
  Object.assign(root, { x: 57, y: -23 })
  const ab = edge('a', 'b')
  const accepted = updateTreeData(nodes, [ab], 'b', ready)
  assert.equal(accepted.nodes[0], root)
  assert.equal(root.x, 57)
  assert.equal(root.y, -23)
  assert.ok(Math.abs(distance(root, accepted.nodes[1]) - TREE_LINK_LENGTH) < 1e-8)
  assert.notEqual(accepted.links[0], ab)
  assert.equal(updateTreeData(nodes, [ab], 'b', accepted), accepted)

  const back = updateTreeData(nodes, [], 'b', accepted)
  assert.deepEqual(back, { nodes: [root], links: [] })
  const restarted = updateTreeData(nodes, [], 'b', empty)
  assert.deepEqual([restarted.nodes[0].x, restarted.nodes[0].y], [0, 0])
})

test('preview nodes retain their graph accents by ID even with matching labels', () => {
  const models = new Map([
    ['a', { id: 'a', label: 'Same', group: 'blue', accent: GROUP_COLORS.blue }],
    ['b', { id: 'b', label: 'Same', group: 'pink', accent: GROUP_COLORS.pink }],
  ])
  const ready = updateTreeData(models, [], 'b', empty)
  const accepted = updateTreeData(models, [edge('a', 'b')], 'b', ready)
  assert.deepEqual(accepted.nodes.map(({ id, accent }) => [id, accent]), [
    ['b', GROUP_COLORS.pink],
    ['a', GROUP_COLORS.blue],
  ])
})

test('Kruskal starts separate trees and merges without replacing existing nodes', () => {
  assert.equal(updateTreeData(nodes, [], null, empty), empty)
  const ab = edge('a', 'b'), cd = edge('c', 'd'), bc = edge('b', 'c')
  const first = updateTreeData(nodes, [ab], null, empty)
  const forest = updateTreeData(nodes, [ab, cd], null, first)
  assert.deepEqual(forest.nodes.map(({ id }) => id), ['a', 'b', 'c', 'd'])
  assert.ok(first.nodes.every((node) => distance(node, forest.nodes[2]) >= 50))
  const merged = updateTreeData(nodes, [ab, cd, bc], null, forest)
  assert.equal(merged.links.length, 3)
  assert.ok(merged.nodes.every((node, i) => node === forest.nodes[i]))

  const back = updateTreeData(nodes, [ab], null, merged)
  assert.deepEqual(back.nodes, first.nodes)
  assert.equal(back.links.length, 1)
})

test('Prim preview retains isolated component roots and removes them when stepping back', () => {
  const ab = edge('a', 'b')
  const first = updateTreeData(nodes, [ab], 'a', empty, ['a'])
  const isolated = updateTreeData(nodes, [ab], 'a', first, ['a', 'c'])
  const forest = updateTreeData(nodes, [ab], 'a', isolated, ['a', 'c', 'd'])
  assert.deepEqual(forest.nodes.map(({ id }) => id).sort(), ['a', 'b', 'c', 'd'])
  assert.equal(forest.links.length, 1)
  assert.equal(forest.nodes.find(({ id }) => id === 'c'), isolated.nodes.find(({ id }) => id === 'c'))
  assert.equal(updateTreeData(nodes, [ab], 'a', forest, ['a', 'c', 'd']), forest)
  const back = updateTreeData(nodes, [ab], 'a', forest, ['a'])
  assert.deepEqual(back.nodes, first.nodes)
  assert.equal(back.links.length, 1)
})

test('the completed Kruskal forest includes isolated nodes without losing existing positions', () => {
  const ab = edge('a', 'b')
  const partial = updateTreeData(nodes, [ab], null, empty)
  const completed = updateTreeData(nodes, [ab], null, partial, [], true)
  assert.deepEqual(completed.nodes.map(({ id }) => id), ['a', 'b', 'c', 'd', 'e'])
  assert.equal(completed.nodes[0], partial.nodes[0])
  assert.equal(completed.links.length, 1)
  assert.deepEqual(updateTreeData(nodes, [ab], null, completed).nodes, partial.nodes)
})
