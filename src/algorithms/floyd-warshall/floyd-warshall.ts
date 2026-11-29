import type { GraphModel } from '../../graph/model/graph.ts'

type DistanceMatrix = readonly (readonly number[])[]

type FloydWarshallComparison = {
  from: number
  to: number
  previous: number
  firstLeg: number
  secondLeg: number
  candidate: number
  outcome: 'improved' | 'unchanged' | 'unreachable'
}

export type FloydWarshallFrame = { distances: DistanceMatrix } & (
  | { through: number; comparison: FloydWarshallComparison; negativeCycle: false; complete: false }
  | { through: null; comparison?: undefined; negativeCycle: boolean; complete: boolean }
)

export function buildFloydWarshallTimeline(graph: GraphModel) {
  const { nodes, edges } = graph
  const size = nodes.length
  const passLength = size * size
  const lastIndex = size ? size * passLength + 1 : -1

  const index = new Map(nodes.map(({ id }, position) => [id, position]))
  const initial = nodes.map((_, row) => nodes.map((_, col) => row === col ? 0 : Infinity))
  for (const { source, target, weight } of edges) {
    const from = index.get(source)!
    const to = index.get(target)!
    initial[from][to] = initial[to][from] = Math.min(weight, initial[from][to])
  }

  // Keep only pass boundaries. Each cell reads both legs from the start of its pass.
  const passes = [initial]
  for (let through = 0; through < size; through++) {
    const before = passes[through]
    passes.push(before.map((row) => row.map((distance, to) => {
      const firstLeg = row[through]
      const secondLeg = before[through][to]
      return firstLeg === Infinity || secondLeg === Infinity ? distance : Math.min(distance, firstLeg + secondLeg)
    })))
  }

  const distances = passes[size].map((row) => [...row])
  const negativeNodes = nodes.map((_, i) => i).filter((i) => distances[i][i] < 0)
  for (const through of negativeNodes) {
    for (let from = 0; from < size; from++) {
      if (distances[from][through] === Infinity) continue
      for (let to = 0; to < size; to++) {
        if (distances[through][to] !== Infinity) distances[from][to] = -Infinity
      }
    }
  }

  function frameAt(step: number): FloydWarshallFrame | undefined {
    if (step < 0 || step > lastIndex) return
    if (step === 0) return { through: null, distances: initial, complete: false, negativeCycle: false }
    if (step === lastIndex) return { through: null, distances, complete: true, negativeCycle: negativeNodes.length > 0 }

    const through = Math.floor((step - 1) / passLength)
    const cell = (step - 1) % passLength
    const from = Math.floor(cell / size)
    const to = cell % size
    const before = passes[through]
    const after = passes[through + 1]
    const previous = before[from][to]
    const firstLeg = before[from][through]
    const secondLeg = before[through][to]
    const unreachable = firstLeg === Infinity || secondLeg === Infinity
    const candidate = unreachable ? Infinity : firstLeg + secondLeg
    const outcome = unreachable ? 'unreachable' : candidate < previous ? 'improved' : 'unchanged'

    // In this pass, only the cells up to and including the current one have been checked.
    const partial = before.map((row, i) => {
      if (i < from) return after[i]
      if (i > from) return row
      return [...after[i].slice(0, to + 1), ...row.slice(to + 1)]
    })
    return { through, comparison: { from, to, previous, firstLeg, secondLeg, candidate, outcome },
      distances: partial, complete: false, negativeCycle: false }
  }

  return { frameAt, lastIndex }
}
