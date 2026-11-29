import { useMemo } from 'react'
import type { GraphModel } from '../graph/model/graph'
import type { AlgorithmHighlights } from '../graph/rendering/algorithm-highlights'
import { isDijkstraPaperFrame } from './dijkstra-paper/dijkstra-paper'
import { buildFloydWarshallTimeline } from './floyd-warshall/floyd-warshall'
import { buildSearchTimeline, type GraphAlgorithm } from './graph-algorithms'
import { usePlayback } from './use-playback'

export function useGraphAlgorithm(graph: GraphModel, algorithm: GraphAlgorithm | null, startNodeId: string | null, speed: number) {
  const search = useMemo(() => algorithm && algorithm !== 'floyd-warshall' ? buildSearchTimeline(graph, algorithm, startNodeId) : null,
    [algorithm, graph, startNodeId])
  const floydWarshall = useMemo(() => algorithm === 'floyd-warshall' ? buildFloydWarshallTimeline(graph) : null, [algorithm, graph])
  const playback = usePlayback(floydWarshall?.lastIndex ?? (search?.frames.length ?? 0) - 1, speed, 550)
  const searchFrame = search?.frames[playback.index]
  const matrixFrame = floydWarshall?.frameAt(playback.index)
  const throughNodeId = matrixFrame?.through == null ? null : graph.nodes[matrixFrame.through].id
  const highlights = useMemo<AlgorithmHighlights | undefined>(() => {
    if (!searchFrame && !throughNodeId) return
    const acceptedEdgeIds = new Set<string>()
    for (const id of searchFrame?.visited ?? []) {
      const parent = searchFrame?.parents.get(id)
      if (parent) acceptedEdgeIds.add(parent.edgeId)
    }
    const activeNodeId = searchFrame?.activeNodeId ?? throughNodeId
    const comparison = isDijkstraPaperFrame(searchFrame) && searchFrame.step.kind === 'compare' ? searchFrame.step : null
    const improved = comparison !== null && comparison.candidate < comparison.previous
    const standardCandidate = algorithm === 'dijkstra' && activeNodeId ? searchFrame?.parents.get(activeNodeId)?.edgeId ?? null : null
    return {
      startNodeId,
      activeNodeId,
      acceptedEdgeIds,
      candidateEdgeId: improved ? comparison.edgeId : standardCandidate,
      rejectedEdgeId: comparison && !improved ? comparison.edgeId : null,
    }
  }, [algorithm, searchFrame, startNodeId, throughNodeId])

  return { playback, highlights, searchFrame, matrixFrame, error: search?.error }
}
