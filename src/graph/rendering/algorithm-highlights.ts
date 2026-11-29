import { EDGE_COLOR, MST_ACCEPTED_COLOR, MST_CANDIDATE_COLOR, MST_REJECTED_COLOR, MST_START_COLOR } from '../graph-colors.ts'

export type AlgorithmHighlights = {
  acceptedEdgeIds: ReadonlySet<string>
  candidateEdgeId: string | null
  rejectedEdgeId: string | null
  startNodeId: string | null
  activeNodeId?: string | null
}

export function baseEdgeColor(highlights: AlgorithmHighlights | undefined) {
  return highlights ? '#696b70' : EDGE_COLOR
}

export function algorithmEdgeColor(highlights: AlgorithmHighlights | undefined, id: string) {
  if (!highlights) return undefined
  if (id === highlights.rejectedEdgeId) return MST_REJECTED_COLOR
  if (id === highlights.candidateEdgeId) return MST_CANDIDATE_COLOR
  if (highlights.acceptedEdgeIds.has(id)) return MST_ACCEPTED_COLOR
}

export function isAlgorithmEdgeLabeled(highlights: AlgorithmHighlights | undefined, id: string) {
  return id === highlights?.candidateEdgeId || id === highlights?.rejectedEdgeId
}

export function algorithmNodeColor(highlights: AlgorithmHighlights | undefined, id: string) {
  if (id === highlights?.activeNodeId) return MST_CANDIDATE_COLOR
  if (id === highlights?.startNodeId) return MST_START_COLOR
}
