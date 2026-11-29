import type { GraphModel } from '../graph/model/graph.ts'

export type SearchAlgorithm = 'bfs' | 'dfs' | 'dijkstra'
export type GraphAlgorithm = SearchAlgorithm | 'floyd-warshall'

type Neighbor = { nodeId: string; edgeId: string; weight: number }
type SearchParent = Pick<Neighbor, 'nodeId' | 'edgeId'>

export type SearchFrame = {
  activeNodeId: string | null
  visited: readonly string[]
  frontier: readonly string[]
  parents: ReadonlyMap<string, SearchParent>
  distances?: ReadonlyMap<string, number>
  complete: boolean
}

export type FloydWarshallFrame = {
  through: number | null
  distances: readonly (readonly number[])[]
  updates: number
  negativeCycle: boolean
  complete: boolean
}

function buildAdjacency(graph: GraphModel) {
  const adjacency = new Map(graph.nodes.map(({ id }) => [id, [] as Neighbor[]]))
  for (const { id: edgeId, source, target, weight } of graph.edges) {
    adjacency.get(source)?.push({ nodeId: target, edgeId, weight })
    adjacency.get(target)?.push({ nodeId: source, edgeId, weight })
  }
  return adjacency
}

export function buildSearchTimeline(graph: GraphModel, algorithm: SearchAlgorithm, start: string | null) {
  const frames: SearchFrame[] = []
  if (algorithm === 'dijkstra' && graph.edges.some(({ weight }) => weight < 0)) {
    return { frames, error: 'Dijkstra requires nonnegative edge weights. Edit the weights or switch algorithms.' }
  }
  if (start === null || !graph.nodes.some(({ id }) => id === start)) return { frames }

  const adjacency = buildAdjacency(graph)
  const parents = new Map<string, SearchParent>()
  const visited = new Set<string>()
  const distances = algorithm === 'dijkstra' ? new Map([[start, 0]]) : undefined

  function snapshot(activeNodeId: string | null, frontier: readonly string[], complete = false) {
    frames.push({ activeNodeId, visited: [...visited], frontier, parents: new Map(parents),
      distances: distances && new Map(distances), complete })
  }

  snapshot(null, [start])
  if (distances) {
    const frontier = [start]
    while (frontier.length) {
      const cost = (id: string) => distances.get(id)!
      frontier.sort((a, b) => cost(a) - cost(b))
      const id = frontier.shift()!
      visited.add(id)
      for (const { nodeId, edgeId, weight } of adjacency.get(id)!) {
        if (visited.has(nodeId)) continue
        const previous = distances.get(nodeId)
        const next = cost(id) + weight
        if (next >= (previous ?? Infinity)) continue
        if (previous === undefined) frontier.push(nodeId)
        distances.set(nodeId, next)
        parents.set(nodeId, { nodeId: id, edgeId })
      }
      snapshot(id, [...frontier].sort((a, b) => cost(a) - cost(b)))
    }
  } else if (algorithm === 'dfs') {
    const stack = [{ id: start, next: 0 }]
    visited.add(start)
    snapshot(start, [start])
    while (stack.length) {
      const top = stack[stack.length - 1]
      const neighbor = adjacency.get(top.id)![top.next++]
      if (!neighbor) {
        stack.pop()
        continue
      }
      const { nodeId, edgeId } = neighbor
      if (visited.has(nodeId)) continue
      visited.add(nodeId)
      parents.set(nodeId, { nodeId: top.id, edgeId })
      stack.push({ id: nodeId, next: 0 })
      snapshot(nodeId, stack.map(({ id }) => id))
    }
  } else {
    const queue = [start]
    for (let next = 0; next < queue.length; next++) {
      const id = queue[next]
      visited.add(id)
      for (const { nodeId, edgeId } of adjacency.get(id)!) {
        if (visited.has(nodeId) || parents.has(nodeId)) continue
        queue.push(nodeId)
        parents.set(nodeId, { nodeId: id, edgeId })
      }
      snapshot(id, queue.slice(next + 1))
    }
  }
  snapshot(null, [], true)
  return { frames }
}

export function buildFloydWarshallTimeline(graph: GraphModel): FloydWarshallFrame[] {
  const { nodes, edges } = graph
  const size = nodes.length
  if (!size) return []

  const index = new Map(nodes.map(({ id }, position) => [id, position]))
  const distances = nodes.map((_, row) => nodes.map((_, col) => row === col ? 0 : Infinity))
  for (const { source, target, weight } of edges) {
    const from = index.get(source)!
    const to = index.get(target)!
    distances[from][to] = distances[to][from] = Math.min(weight, distances[from][to])
  }
  const frames: FloydWarshallFrame[] = []
  function snapshot(through: number | null, updates: number, complete = false, negativeCycle = false) {
    frames.push({ through, updates, complete, negativeCycle, distances: distances.map((row) => [...row]) })
  }

  snapshot(null, 0)
  for (let through = 0; through < size; through++) {
    const before = frames[frames.length - 1].distances
    let updates = 0
    for (let from = 0; from < size; from++) {
      if (before[from][through] === Infinity) continue
      for (let to = 0; to < size; to++) {
        if (before[through][to] === Infinity) continue
        const next = before[from][through] + before[through][to]
        if (next < distances[from][to]) {
          distances[from][to] = next
          updates++
        }
      }
    }
    snapshot(through, updates)
  }

  const negativeNodes = nodes.map((_, i) => i).filter((i) => distances[i][i] < 0)
  for (const through of negativeNodes) {
    for (let from = 0; from < size; from++) {
      if (distances[from][through] === Infinity) continue
      for (let to = 0; to < size; to++) {
        if (distances[through][to] !== Infinity) distances[from][to] = -Infinity
      }
    }
  }
  snapshot(null, 0, true, negativeNodes.length > 0)
  return frames
}
