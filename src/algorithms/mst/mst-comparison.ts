import type { GraphModel } from '../../graph/model/graph'
import type { MstAlgorithm, MstFrame } from './mst'

export type MstComparisonRow = {
  edgeId: string
  sourceId: string
  targetId: string
  weight: number
  status: 'current' | 'best' | 'accepted' | 'rejected' | 'eligible' | 'same-component' | 'in-tree' | 'unreached'
  reason: string
}

export function getMstComparison(
  graph: GraphModel,
  algorithm: MstAlgorithm,
  frames: readonly MstFrame[],
  frameIndex: number,
  primComparison?: NonNullable<MstFrame['primComparisons']>[number],
): MstComparisonRow[] {
  const frame = frames[frameIndex]
  const probe = algorithm === 'prim' && frame?.phase === 'consider' ? primComparison : undefined
  const currentId = probe?.edgeId ?? frame?.edgeId
  const isDecision = frame?.phase === 'accept' || frame?.phase === 'reject'
  const previous = isDecision ? frames[frameIndex - 1] : undefined
  // Accept frames already include the merge and, for Prim, the newly reached node.
  const state = isDecision
    ? previous?.phase === 'consider' && previous.edgeId === currentId ? previous : undefined
    : frame
  const accepted = new Set((state ?? frame)?.acceptedEdgeIds)
  const rejected = new Set<string>()
  for (let i = 0; frame && i < frameIndex; i++) {
    const prior = frames[i]
    if (prior?.phase === 'reject' && prior.edgeId !== null) rejected.add(prior.edgeId)
  }
  const components = new Map<string, number>()
  state?.components.forEach((component, index) => {
    for (const id of component) components.set(id, index)
  })
  const visited = new Set(state?.visitedNodeIds)
  const current = graph.edges.find(({ id }) => id === currentId)

  // Match the engine's code-unit ID order, not locale order.
  return [...graph.edges].sort((a, b) => a.weight - b.weight || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    .map(({ id, source, target, weight }) => {
      const row = (status: MstComparisonRow['status'], reason: string): MstComparisonRow => ({
        edgeId: id, sourceId: source, targetId: target, weight, status, reason,
      })
      const sourceComponent = components.get(source)
      const sameComponent = source === target || (sourceComponent !== undefined && sourceComponent === components.get(target))
      const cycleReason = 'Both endpoints are in the same component; adding this edge would create a cycle.'
      const sourceVisited = visited.has(source)
      const targetVisited = visited.has(target)

      if (id === currentId) {
        if (probe) return row('current', id === probe.bestEdgeId
          ? 'This frontier edge is the best candidate so far.'
          : 'This frontier edge does not beat the best candidate so far.')
        if (algorithm === 'kruskal' && (sameComponent || frame?.phase === 'reject')) return row('current', cycleReason)
        if (!state) return row('current', 'The selection state for this edge is unavailable.')
        return row('current', algorithm === 'kruskal'
          ? 'First remaining edge by weight (ties by edge ID); it joins two components.'
          : 'First edge crossing from the tree to an unreached node by weight (ties by edge ID).')
      }
      if (id === probe?.bestEdgeId) return row('best', 'Best frontier edge checked so far. Ties are broken by edge ID.')
      if (accepted.has(id)) return row('accepted', 'Accepted in an earlier step.')
      if (rejected.has(id)) return row('rejected', 'Rejected in an earlier step because it would create a cycle.')

      if (algorithm === 'kruskal' && sameComponent) return row('same-component', cycleReason)
      if (algorithm === 'prim') {
        if (!state) return row('unreached', 'No Prim tree is available for this step.')
        if (sourceVisited && targetVisited) return row('in-tree', 'Both endpoints are already in the tree.')
        if (!sourceVisited && !targetVisited) return row('unreached', 'Neither endpoint is in the tree, so this edge does not cross the frontier.')
      }
      if (!probe && current && weight > current.weight) return row('eligible', 'Heavier than the current edge.')
      if (!probe && current && weight === current.weight && id > current.id) {
        return row('eligible', 'Same weight as the current edge, but its edge ID sorts later.')
      }
      return row('eligible', algorithm === 'kruskal'
        ? 'Joins two different components.'
        : 'Crosses from the tree to an unreached node.')
    })
}
