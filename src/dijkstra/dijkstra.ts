import type { GraphModel } from '../graph/model/graph'

export type DijkstraPhase = 'ready' | 'select' | 'relax' | 'done'

export type DijkstraFrame = {
  phase: DijkstraPhase
  currentNodeId: string | null
  targetNodeId: string | null
  edgeId: string | null
  improved: boolean
  candidateDistance: number | null
  previousDistance: number | null
  distances: Readonly<Record<string, number>>
  predecessors: Readonly<Record<string, string | null>>
  predecessorEdgeIds: Readonly<Record<string, string | null>>
  settledNodeIds: readonly string[]
  frontierNodeIds: readonly string[]
  settledEdgeIds: readonly string[]
  treeWeight: number
  shortestPathNodeIds: readonly string[]
  shortestPathEdgeIds: readonly string[]
}

function compareIds(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0
}

export function hasNegativeWeights(graph: GraphModel): boolean {
  return graph.edges.some((edge) => edge.weight < 0)
}

export function formatDistance(value: number): string {
  return Number.isFinite(value) ? String(value) : '∞'
}

export function buildDijkstraTimeline(
  graph: GraphModel,
  startNodeId?: string,
  goalNodeId?: string,
): DijkstraFrame[] {
  const nodeIds = graph.nodes.map(({ id }) => id).sort(compareIds)
  const nodeSet = new Set(nodeIds)
  if (startNodeId === undefined || !nodeSet.has(startNodeId)) return []
  if (hasNegativeWeights(graph)) return []

  const goal = goalNodeId !== undefined && nodeSet.has(goalNodeId) ? goalNodeId : undefined
  const edgeWeightById = new Map(graph.edges.map(({ id, weight }) => [id, weight]))

  const distances: Record<string, number> = {}
  const predecessors: Record<string, string | null> = {}
  const predecessorEdgeIds: Record<string, string | null> = {}
  for (const id of nodeIds) {
    distances[id] = id === startNodeId ? 0 : Infinity
    predecessors[id] = null
    predecessorEdgeIds[id] = null
  }

  const settled = new Set<string>()
  const settledNodeIds: string[] = []
  const settledEdgeIds: string[] = []
  let treeWeight = 0
  const frames: DijkstraFrame[] = []

  function computeFrontier(): string[] {
    return nodeIds
      .filter((id) => !settled.has(id) && Number.isFinite(distances[id]))
      .sort((a, b) => distances[a] - distances[b] || compareIds(a, b))
  }

  function reconstructPath(endId: string): { nodes: string[]; edges: string[] } {
    const nodes: string[] = []
    const edges: string[] = []
    let cursor: string | null = endId
    while (cursor !== null) {
      nodes.push(cursor)
      const edgeId: string | null = predecessorEdgeIds[cursor]
      if (edgeId !== null) edges.push(edgeId)
      cursor = predecessors[cursor]
    }
    nodes.reverse()
    edges.reverse()
    return { nodes, edges }
  }

  function snapshot(
    phase: DijkstraPhase,
    details: {
      currentNodeId?: string | null
      targetNodeId?: string | null
      edgeId?: string | null
      improved?: boolean
      candidateDistance?: number | null
      previousDistance?: number | null
    } = {},
  ) {
    const path = goal !== undefined && settled.has(goal)
      ? reconstructPath(goal)
      : { nodes: [], edges: [] }

    frames.push({
      phase,
      currentNodeId: details.currentNodeId ?? null,
      targetNodeId: details.targetNodeId ?? null,
      edgeId: details.edgeId ?? null,
      improved: details.improved ?? false,
      candidateDistance: details.candidateDistance ?? null,
      previousDistance: details.previousDistance ?? null,
      distances: { ...distances },
      predecessors: { ...predecessors },
      predecessorEdgeIds: { ...predecessorEdgeIds },
      settledNodeIds: [...settledNodeIds],
      frontierNodeIds: computeFrontier(),
      settledEdgeIds: [...settledEdgeIds],
      treeWeight,
      shortestPathNodeIds: path.nodes,
      shortestPathEdgeIds: path.edges,
    })
  }

  snapshot('ready')

  while (true) {
    const next = computeFrontier()[0]
    if (next === undefined) break

    settled.add(next)
    settledNodeIds.push(next)
    const incomingEdgeId = predecessorEdgeIds[next]
    if (incomingEdgeId !== null) {
      settledEdgeIds.push(incomingEdgeId)
      treeWeight += edgeWeightById.get(incomingEdgeId) ?? 0
    }

    snapshot('select', { currentNodeId: next, edgeId: incomingEdgeId })

    if (goal !== undefined && next === goal) break

    for (const edge of graph.edges) {
      if (edge.source !== next && edge.target !== next) continue
      const neighbor = edge.source === next ? edge.target : edge.source
      if (settled.has(neighbor)) continue

      const previousDistance = distances[neighbor]
      const candidateDistance = distances[next] + edge.weight
      const improved = candidateDistance < previousDistance
      if (improved) {
        distances[neighbor] = candidateDistance
        predecessors[neighbor] = next
        predecessorEdgeIds[neighbor] = edge.id
      }
      snapshot('relax', {
        currentNodeId: next,
        targetNodeId: neighbor,
        edgeId: edge.id,
        improved,
        candidateDistance,
        previousDistance,
      })
    }
  }

  snapshot('done')
  return frames
}
