import type { GraphModel } from '../../graph/model/graph.ts'
import { buildAdjacency } from '../adjacency.ts'
import type { SearchFrame, SearchParent } from '../graph-algorithms.ts'

export function buildDijkstraTimeline(graph: GraphModel, start: string | null) {
  const frames: SearchFrame[] = []
  if (graph.edges.some(({ weight }) => weight < 0)) {
    return { frames, error: 'Dijkstra requires nonnegative edge weights. Edit the weights or switch algorithms.' }
  }
  if (start === null || !graph.nodes.some(({ id }) => id === start)) return { frames }

  const adjacency = buildAdjacency(graph)
  const parents = new Map<string, SearchParent>()
  const visited = new Set<string>()
  const distances = new Map([[start, 0]])
  const frontier = [start]
  const cost = (id: string) => distances.get(id)!

  function snapshot(activeNodeId: string | null, frontier: readonly string[], complete = false) {
    frames.push({ activeNodeId, visited: [...visited], frontier, parents: new Map(parents),
      distances: new Map(distances), complete })
  }

  snapshot(null, [...frontier])
  while (frontier.length) {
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
  snapshot(null, [], true)
  return { frames }
}
