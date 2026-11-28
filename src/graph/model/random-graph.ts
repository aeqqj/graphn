import type { GraphModel } from './graph.ts'
import { GROUP_COLORS } from '../graph-colors.ts'
import { addNode } from './graph-editing.ts'

export type RandomGraphOptions = {
  nodeCount: number | { min: number; max: number }
  density: number
  weightMin?: number
  weightMax?: number
  weightDistribution?: 'uniform' | 'triangular'
  /** Same contract as Math.random: return a number in [0, 1). */
  rng?: () => number
}

type Pair = [number, number]
const groups = Object.entries(GROUP_COLORS)

function clamp(value: number, min: number, max: number): number {
  return Number.isNaN(value) ? min : Math.max(min, Math.min(max, value))
}

function shuffle<T>(items: T[], randomIndex: (limit: number) => number): void {
  for (let i = items.length - 1; i > 0; i--) {
    const j = randomIndex(i + 1)
    ;[items[i], items[j]] = [items[j], items[i]]
  }
}

function clampNodeCount(value: number): number {
  return Math.round(clamp(value, 2, 60))
}

function clampWeight(value: number, fallback: number): number {
  return Math.round(clamp(Number.isFinite(value) ? value : fallback, -999, 999))
}

/** Density is a percentage of possible edges, with a spanning tree as the minimum. */
export function generateRandomGraph({
  nodeCount, density, weightMin = 1, weightMax = 10, weightDistribution = 'uniform', rng = Math.random,
}: RandomGraphOptions): GraphModel {
  const randomIndex = (limit: number) => Math.floor(rng() * limit)
  let count: number
  if (typeof nodeCount === 'number') {
    count = clampNodeCount(nodeCount)
  } else {
    const a = clampNodeCount(nodeCount.min)
    const b = clampNodeCount(nodeCount.max)
    count = Math.min(a, b) + randomIndex(Math.abs(a - b) + 1)
  }
  const percent = clamp(density, 0, 100)
  const possibleEdges = count * (count - 1) / 2
  const targetEdges = Math.max(count - 1, Math.round(possibleEdges * percent / 100))
  const a = clampWeight(weightMin, 1)
  const b = clampWeight(weightMax, 10)
  const minWeight = Math.min(a, b)
  const weightSpan = Math.abs(a - b)
  const randomWeight = weightDistribution === 'triangular'
    ? () => minWeight + Math.round(((rng() + rng()) / 2) * weightSpan)
    : () => minWeight + randomIndex(weightSpan + 1)

  let emptyGraph: GraphModel = { nodes: [], edges: [] }
  for (let i = 0; i < count; i++) emptyGraph = addNode(emptyGraph)
  const nodes = emptyGraph.nodes.map((node, index) => {
    const [group, accent] = groups[index % groups.length]
    return { ...node, group, accent }
  })

  // Connect each node in a shuffled order to a random earlier node.
  const order = nodes.map((_, index) => index)
  shuffle(order, randomIndex)
  const pairs: Pair[] = []
  const backbone = new Set<string>()
  for (let i = 1; i < count; i++) {
    const a = order[i]
    const b = order[randomIndex(i)]
    const source = Math.min(a, b)
    const target = Math.max(a, b)
    pairs.push([source, target])
    backbone.add(`${source}:${target}`)
  }

  if (pairs.length < targetEdges) {
    const remaining: Pair[] = []
    for (let a = 0; a < count; a++) {
      for (let b = a + 1; b < count; b++) {
        if (!backbone.has(`${a}:${b}`)) remaining.push([a, b])
      }
    }
    shuffle(remaining, randomIndex)
    pairs.push(...remaining.slice(0, targetEdges - pairs.length))
  }

  const edges = pairs.map(([source, target], index) => ({
    id: `edge-${index + 1}`,
    source: nodes[source].id,
    target: nodes[target].id,
    weight: randomWeight(),
  }))
  return { nodes, edges }
}
