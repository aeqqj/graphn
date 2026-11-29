import type { GraphEdge, GraphModel } from '../../graph/model/graph'

export type MstAlgorithm = 'kruskal' | 'prim'

type PrimComparison = { edgeId: string; bestEdgeId: string }

export type MstFrame = {
  phase: 'ready' | 'start-component' | 'consider' | 'accept' | 'reject' | 'done'
  edgeId: string | null
  acceptedEdgeIds: readonly string[]
  totalWeight: number
  components: readonly (readonly string[])[]
  visitedNodeIds: readonly string[]
  frontierNodeIds: readonly string[]
  componentRootIds?: readonly string[]
  primComparisons?: readonly PrimComparison[]
}

function compareEdges(a: GraphEdge, b: GraphEdge): number {
  return a.weight - b.weight || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
}

export function buildMstTimeline(graph: GraphModel, algorithm: MstAlgorithm, startNodeId?: string): MstFrame[] {
  const nodeIds = graph.nodes.map(({ id }) => id).sort()
  const parents = new Map(nodeIds.map((id) => [id, id]))
  if (algorithm === 'prim' && (startNodeId === undefined || !parents.has(startNodeId))) return []

  const frames: MstFrame[] = []
  const acceptedEdgeIds: string[] = []
  const visited = new Set<string>()
  const componentRootIds: string[] = []
  let frontier: string[] = []
  let totalWeight = 0

  function find(id: string): string {
    let parent = parents.get(id)!
    while (parent !== id) {
      const grandparent = parents.get(parent)!
      parents.set(id, grandparent)
      id = parent
      parent = grandparent
    }
    return id
  }

  function snapshot(phase: MstFrame['phase'], edgeId: string | null = null, primComparisons?: readonly PrimComparison[]) {
    const components = new Map<string, string[]>()
    for (const id of nodeIds) {
      const root = find(id)
      const component = components.get(root)
      if (component) component.push(id)
      else components.set(root, [id])
    }
    frames.push({
      phase,
      edgeId,
      acceptedEdgeIds: [...acceptedEdgeIds],
      totalWeight,
      components: [...components.values()],
      visitedNodeIds: nodeIds.filter((id) => visited.has(id)),
      frontierNodeIds: [...frontier],
      ...(algorithm === 'prim' ? { componentRootIds: [...componentRootIds] } : {}),
      ...(primComparisons ? { primComparisons } : {}),
    })
  }

  function accept(edge: GraphEdge, sourceRoot: string, targetRoot: string) {
    parents.set(targetRoot, sourceRoot)
    acceptedEdgeIds.push(edge.id)
    totalWeight += edge.weight
  }

  function findCrossingEdge() {
    const neighbors = new Set<string>()
    const primComparisons: PrimComparison[] = []
    let next: { edge: GraphEdge; nodeId: string } | undefined
    for (const edge of graph.edges) {
      const sourceVisited = visited.has(edge.source)
      if (sourceVisited === visited.has(edge.target)) continue
      const nodeId = sourceVisited ? edge.target : edge.source
      neighbors.add(nodeId)
      if (!next || compareEdges(edge, next.edge) < 0) next = { edge, nodeId }
      primComparisons.push({ edgeId: edge.id, bestEdgeId: next.edge.id })
    }
    frontier = [...neighbors].sort()
    return next && { ...next, primComparisons }
  }

  if (algorithm === 'kruskal') {
    snapshot('ready')
    for (const edge of [...graph.edges].sort(compareEdges)) {
      if (acceptedEdgeIds.length === nodeIds.length - 1) break
      snapshot('consider', edge.id)
      const sourceRoot = find(edge.source)
      const targetRoot = find(edge.target)
      if (sourceRoot === targetRoot) {
        snapshot('reject', edge.id)
      } else {
        accept(edge, sourceRoot, targetRoot)
        snapshot('accept', edge.id)
      }
    }
  } else {
    for (const rootId of [startNodeId!, ...nodeIds.filter((id) => id !== startNodeId)]) {
      if (visited.has(rootId)) continue
      componentRootIds.push(rootId)
      visited.add(rootId)
      let next = findCrossingEdge()
      snapshot(componentRootIds.length === 1 ? 'ready' : 'start-component')
      while (next) {
        const { edge, nodeId, primComparisons } = next
        snapshot('consider', edge.id, primComparisons)
        accept(edge, find(edge.source), find(edge.target))
        visited.add(nodeId)
        next = findCrossingEdge()
        snapshot('accept', edge.id)
      }
    }
  }

  snapshot('done')
  return frames
}
