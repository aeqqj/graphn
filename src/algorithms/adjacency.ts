import type { GraphModel } from '../graph/model/graph.ts'

type Neighbor = { nodeId: string; edgeId: string; weight: number }

export function buildAdjacency(graph: GraphModel) {
  const adjacency = new Map(graph.nodes.map(({ id }) => [id, [] as Neighbor[]]))
  for (const { id: edgeId, source, target, weight } of graph.edges) {
    adjacency.get(source)?.push({ nodeId: target, edgeId, weight })
    adjacency.get(target)?.push({ nodeId: source, edgeId, weight })
  }
  return adjacency
}
