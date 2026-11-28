import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { test } from 'node:test'
import { lesMiserablesGraph } from '../src/graph/model/les-miserables.ts'

test('Les Misérables preserves the 77 characters and 254 weighted co-occurrences', () => {
  const { nodes, edges } = lesMiserablesGraph
  const ids = new Set(nodes.map(({ id }) => id))
  assert.equal(nodes.length, 77)
  assert.equal(ids.size, 77)
  assert.equal(edges.length, 254)
  assert.equal(new Set(edges.map(({ id }) => id)).size, 254)

  const triples = edges.map(({ source, target, weight }) => {
    assert.ok(ids.has(source) && ids.has(target))
    assert.notEqual(source, target)
    return [...[source, target].sort(), weight]
  }).sort()
  assert.equal(new Set(triples.map(([a, b]) => `${a}-${b}`)).size, 254)

  // SHA-256 of the sorted undirected triples from the NetworkX 3.7 source.
  assert.equal(
    createHash('sha256').update(JSON.stringify(triples)).digest('hex'),
    '7f65fa1074f7c91fe9332b86bf7f464675506426ee15b7b43b1971f54793b907',
  )
})
