import { useMemo } from 'react'
import type { GraphModel } from '../graph/model/graph'
import type { AlgorithmHighlights } from '../graph/rendering/algorithm-highlights'
import { buildFloydWarshallTimeline, buildSearchTimeline, type GraphAlgorithm } from './graph-algorithms'
import { usePlayback } from './use-playback'

export function useGraphAlgorithm(graph: GraphModel, algorithm: GraphAlgorithm | null, startNodeId: string | null, speed: number) {
  const search = useMemo(() => algorithm && algorithm !== 'floyd-warshall' ? buildSearchTimeline(graph, algorithm, startNodeId) : null,
    [algorithm, graph, startNodeId])
  const floydWarshall = useMemo(() => algorithm === 'floyd-warshall' ? buildFloydWarshallTimeline(graph) : [], [algorithm, graph])
  const playback = usePlayback((search?.frames.length ?? floydWarshall.length) - 1, speed, 550)
  const searchFrame = search?.frames[playback.index]
  const matrixFrame = floydWarshall[playback.index]
  const previousMatrix = floydWarshall[playback.index - 1]?.distances
  const throughNodeId = matrixFrame?.through == null ? null : graph.nodes[matrixFrame.through].id
  const highlights = useMemo<AlgorithmHighlights | undefined>(() => {
    if (!searchFrame && !throughNodeId) return
    const acceptedEdgeIds = new Set<string>()
    for (const id of searchFrame?.visited ?? []) {
      const parent = searchFrame?.parents.get(id)
      if (parent) acceptedEdgeIds.add(parent.edgeId)
    }
    const activeNodeId = searchFrame?.activeNodeId ?? throughNodeId
    return {
      startNodeId,
      activeNodeId,
      acceptedEdgeIds,
      candidateEdgeId: algorithm === 'dijkstra' && activeNodeId ? searchFrame?.parents.get(activeNodeId)?.edgeId ?? null : null,
      rejectedEdgeId: null,
    }
  }, [algorithm, searchFrame, startNodeId, throughNodeId])

  return { playback, highlights, searchFrame, matrixFrame, previousMatrix, error: search?.error }
}
