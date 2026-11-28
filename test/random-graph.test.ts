import assert from 'node:assert/strict'
import { test } from 'node:test'
import { generateRandomGraph } from '../src/graph/model/random-graph.ts'

function seededRandom(seed: number): () => number {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 2 ** 32
  }
}

function pairKey(a: string, b: string): string {
  return [a, b].sort().join(':')
}

test('random graphs clamp node counts and density and label nodes in order', () => {
  const tiny = generateRandomGraph({ nodeCount: -1, density: -20, rng: seededRandom(1) })
  assert.deepEqual(tiny.nodes.map(({ label }) => label), ['A', 'B'])
  assert.equal(tiny.edges.length, 1)

  const large = generateRandomGraph({ nodeCount: 90, density: -20, rng: seededRandom(1) })
  assert.equal(large.nodes.length, 60)
  assert.equal(large.edges.length, 59)
  assert.deepEqual(large.nodes.slice(24, 28).map(({ label }) => label), ['Y', 'Z', 'AA', 'AB'])
  assert.equal(large.nodes.at(-1)?.label, 'BH')

  const standard = generateRandomGraph({ nodeCount: 8, density: 35, rng: seededRandom(1) })
  assert.equal(standard.nodes.length, 8)
  assert.equal(standard.edges.length, 10)
})

test('node count ranges sample both endpoints and normalize reversed, equal, and invalid bounds', () => {
  const count = (min: number, max: number, draw: number) =>
    generateRandomGraph({ nodeCount: { min, max }, density: 0, rng: () => draw }).nodes.length

  assert.equal(count(5, 8, 0), 5)
  assert.equal(count(5, 8, 0.5), 7)
  assert.equal(count(8, 5, 0.999), 8)
  assert.equal(count(6, 6, 0.999), 6)
  assert.equal(count(100, -100, 0), 2)
  assert.equal(count(100, -100, 0.999), 60)
  assert.equal(count(NaN, Infinity, 0), 2)
  assert.equal(count(NaN, Infinity, 0.999), 60)
  assert.equal(count(4.4, 7.6, 0), 4)
  assert.equal(count(4.4, 7.6, 0.999), 8)
})

test('a node count range consumes one RNG draw before generating the graph', () => {
  const rng = seededRandom(4)
  const expectedCount = 6 + Math.floor(rng() * 3)
  assert.deepEqual(
    generateRandomGraph({ nodeCount: { min: 6, max: 8 }, density: 35, rng: seededRandom(4) }),
    generateRandomGraph({ nodeCount: expectedCount, density: 35, rng }),
  )
})

test('the spanning backbone keeps a zero-density graph connected', () => {
  const { nodes, edges } = generateRandomGraph({ nodeCount: 40, density: 0, rng: seededRandom(2) })
  assert.equal(edges.length, nodes.length - 1)

  const pending = [nodes[0].id]
  const visited = new Set<string>()
  while (pending.length) {
    const id = pending.pop()!
    if (visited.has(id)) continue
    visited.add(id)
    for (const { source, target } of edges) {
      if (source === id) pending.push(target)
      else if (target === id) pending.push(source)
    }
  }
  assert.equal(visited.size, nodes.length)
})

test('edges have unique IDs and undirected pairs, valid endpoints, and integer weights in range', () => {
  const { nodes, edges } = generateRandomGraph({ nodeCount: 20, density: 60, rng: seededRandom(3) })
  const ids = new Set(nodes.map(({ id }) => id))
  assert.equal(ids.size, nodes.length)
  assert.equal(new Set(edges.map(({ id }) => id)).size, edges.length)
  assert.equal(new Set(edges.map(({ source, target }) => pairKey(source, target))).size, edges.length)
  for (const { source, target, weight } of edges) {
    assert.ok(ids.has(source) && ids.has(target))
    assert.notEqual(source, target)
    assert.ok(Number.isInteger(weight) && weight >= 1 && weight <= 10)
  }

  for (const [value, weight] of [[0, 1], [0.999, 10]]) {
    const graph = generateRandomGraph({ nodeCount: 2, density: 0, rng: () => value })
    assert.equal(graph.edges[0].weight, weight)
  }
})

test('both weight distributions include endpoints and normalize reversed, equal, and invalid bounds', () => {
  for (const weightDistribution of ['uniform', 'triangular'] as const) {
    const weight = (weightMin: number, weightMax: number, draw: number) => generateRandomGraph({
      nodeCount: 2, density: 0, weightMin, weightMax, weightDistribution, rng: () => draw,
    }).edges[0].weight

    assert.equal(weight(5, -4, 0), -4)
    assert.equal(weight(5, -4, 0.999), 5)
    assert.equal(weight(-3, -3, 0.999), -3)
    assert.equal(weight(-2000, 2000, 0), -999)
    assert.equal(weight(-2000, 2000, 0.9999), 999)
    assert.equal(weight(NaN, 4, 0), 1)
    assert.equal(weight(-5, Infinity, 0.999), 10)
    assert.equal(weight(-2.6, 4.6, 0), -3)
    assert.equal(weight(-2.6, 4.6, 0.999), 5)
  }
})

test('seeded triangular weights favor the middle more than uniform weights', () => {
  const options = { nodeCount: 60, density: 100, weightMin: -10, weightMax: 10 }
  const middleCounts = (['uniform', 'triangular'] as const).map((weightDistribution) => {
    const generate = () => generateRandomGraph({ ...options, weightDistribution, rng: seededRandom(7) })
    const graph = generate()
    assert.deepEqual(generate(), graph)
    assert.ok(graph.edges.every(({ weight }) => Number.isInteger(weight) && weight >= -10 && weight <= 10))
    return graph.edges.filter(({ weight }) => Math.abs(weight) <= 2).length
  })
  assert.ok(middleCounts[1] > middleCounts[0] * 1.4)
})

test('full density includes every pair of nodes exactly once', () => {
  const { nodes, edges } = generateRandomGraph({ nodeCount: 12, density: 100, rng: seededRandom(4) })
  const pairs = new Set(edges.map(({ source, target }) => pairKey(source, target)))
  assert.equal(edges.length, 66)
  for (let a = 0; a < nodes.length; a++) {
    for (let b = a + 1; b < nodes.length; b++) {
      assert.ok(pairs.has(pairKey(nodes[a].id, nodes[b].id)))
    }
  }
  assert.deepEqual(generateRandomGraph({ nodeCount: 12, density: 150, rng: seededRandom(4) }), { nodes, edges })
})

test('seeded RNGs reproduce the graph and different seeds can change its topology', () => {
  const options = { nodeCount: 8, density: 35 }
  const first = generateRandomGraph({ ...options, rng: seededRandom(5) })
  const second = generateRandomGraph({ ...options, rng: seededRandom(6) })
  assert.deepEqual(generateRandomGraph({ ...options, rng: seededRandom(5) }), first)
  assert.notDeepEqual(
    new Set(first.edges.map(({ source, target }) => pairKey(source, target))),
    new Set(second.edges.map(({ source, target }) => pairKey(source, target))),
  )
})
