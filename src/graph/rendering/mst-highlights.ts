import { DIJKSTRA_PATH_COLOR, MST_ACCEPTED_COLOR, MST_CANDIDATE_COLOR, MST_REJECTED_COLOR } from '../graph-colors.ts'

export type MstHighlights = {
  acceptedEdgeIds: ReadonlySet<string>
  candidateEdgeId: string | null
  rejectedEdgeId: string | null
  startNodeId: string | null
  pathEdgeIds?: ReadonlySet<string>
  currentNodeId?: string | null
  goalNodeId?: string | null
  settledNodeIds?: ReadonlySet<string>
  nodeDistances?: Readonly<Record<string, number>>
}

export function mstEdgeColor(highlights: MstHighlights | undefined, id: string) {
  if (!highlights) return undefined
  if (id === highlights.rejectedEdgeId) return MST_REJECTED_COLOR
  if (id === highlights.candidateEdgeId) return MST_CANDIDATE_COLOR
  if (highlights.pathEdgeIds?.has(id)) return DIJKSTRA_PATH_COLOR
  if (highlights.acceptedEdgeIds.has(id)) return MST_ACCEPTED_COLOR
}

export function isMstEdgeLabeled(highlights: MstHighlights | undefined, id: string) {
  return id === highlights?.candidateEdgeId || id === highlights?.rejectedEdgeId || Boolean(highlights?.pathEdgeIds?.has(id))
}
