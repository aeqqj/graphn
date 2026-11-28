import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { test } from 'node:test'
import { karateClubGraph } from '../src/graph/model/karate-club.ts'

test('the Karate Club seed preserves the 34 members and 78 weighted ties', () => {
  const { nodes, edges } = karateClubGraph
  const memberIds = Array.from({ length: 34 }, (_, index) => String(index + 1))
  assert.deepEqual(nodes.map(({ id }) => id), memberIds)
  assert.deepEqual(nodes.map(({ label }) => label), memberIds)
  assert.equal(edges.length, 78)
  assert.equal(new Set(edges.map(({ id }) => id)).size, 78)

  const pairs = edges.map(({ source, target, weight }) => [
    Math.min(Number(source), Number(target)), Math.max(Number(source), Number(target)), weight,
  ]).sort(([a, b], [c, d]) => a - c || b - d)
  // SHA-256 of the sorted [source, target, weight] triples derived from NetworkX 3.6.1.
  assert.equal(
    createHash('sha256').update(JSON.stringify(pairs)).digest('hex'),
    '6ac5752f8a52184a17f332b3a9f5c175a31ce14668933fcf2d97f37e1f91a994',
  )

  const reachable = new Set(['1'])
  for (const member of reachable) {
    for (const { source, target } of edges) {
      if (source === member) reachable.add(target)
      if (target === member) reachable.add(source)
    }
  }
  assert.equal(reachable.size, 34)
})
