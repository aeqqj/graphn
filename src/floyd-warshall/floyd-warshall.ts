import type { GraphModel } from '../graph/model/graph'

export type FloydWarshallPhase = 'ready' | 'pivot' | 'relax' | 'done'

export type FloydWarshallFrame = {
  phase: FloydWarshallPhase
  nodeIds: readonly string[]
  pivotIndex: number | null
  pivotNodeId: string | null
  sourceNodeId: string | null
  targetNodeId: string | null
  previousDistance: number | null
  candidateDistance: number | null
  distances: readonly (readonly number[])[]
  next: readonly (readonly (string | null)[])[]
  viaPathNodeIds: readonly string[]
  viaPathEdgeIds: readonly string[]
  updatedCount: number
  hasNegativeCycle: boolean
  negativeCycleNodeIds: readonly string[]
}

function compareIds(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0
}

function pairKey(a: string, b: string): string {
  return a < b ? `${a}\0${b}` : `${b}\0${a}`
}

export function buildEdgeLookup(graph: GraphModel): ReadonlyMap<string, string> {
  const bestWeight = new Map<string, number>()
  const edgeIds = new Map<string, string>()
  for (const edge of graph.edges) {
    const key = pairKey(edge.source, edge.target)
    const current = bestWeight.get(key)
    if (current === undefined || edge.weight < current) {
      bestWeight.set(key, edge.weight)
      edgeIds.set(key, edge.id)
    }
  }
  return edgeIds
}

export function reconstructFloydPath(
  frame: Pick<FloydWarshallFrame, 'nodeIds' | 'next' | 'hasNegativeCycle'>,
  edgeLookup: ReadonlyMap<string, string>,
  fromId: string,
  toId: string,
): { nodeIds: string[]; edgeIds: string[] } {
  if (frame.hasNegativeCycle) return { nodeIds: [], edgeIds: [] }
  const indexById = new Map(frame.nodeIds.map((id, index) => [id, index]))
  const fromIdx = indexById.get(fromId)
  const toIdx = indexById.get(toId)
  if (fromIdx === undefined || toIdx === undefined) return { nodeIds: [], edgeIds: [] }
  if (fromId === toId) return { nodeIds: [fromId], edgeIds: [] }
  if (frame.next[fromIdx][toIdx] === null) return { nodeIds: [], edgeIds: [] }

  const nodeIds = [fromId]
  const edgeIds: string[] = []
  const seen = new Set([fromId])
  let cursor = fromId

  while (cursor !== toId) {
    const cursorIdx = indexById.get(cursor)
    if (cursorIdx === undefined) return { nodeIds: [], edgeIds: [] }
    const step = frame.next[cursorIdx][toIdx]
    if (step === null || seen.has(step)) return { nodeIds: [], edgeIds: [] }
    seen.add(step)
    nodeIds.push(step)
    const edgeId = edgeLookup.get(pairKey(cursor, step))
    if (edgeId !== undefined) edgeIds.push(edgeId)
    cursor = step
  }

  return { nodeIds, edgeIds }
}

export function buildFloydWarshallTimeline(graph: GraphModel): FloydWarshallFrame[] {
  const nodeIds = graph.nodes.map(({ id }) => id).sort(compareIds)
  const n = nodeIds.length
  if (n === 0) return []

  const indexById = new Map(nodeIds.map((id, index) => [id, index]))
  const edgeLookup = buildEdgeLookup(graph)

  const distances: number[][] = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => (i === j ? 0 : Infinity)),
  )
  const next: (string | null)[][] = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => (i === j ? nodeIds[i] : null)),
  )

  for (const edge of graph.edges) {
    const u = indexById.get(edge.source)
    const v = indexById.get(edge.target)
    if (u === undefined || v === undefined) continue
    if (edge.weight < distances[u][v]) {
      distances[u][v] = edge.weight
      distances[v][u] = edge.weight
      next[u][v] = edge.target
      next[v][u] = edge.source
    }
  }

  let updatedCount = 0
  const frames: FloydWarshallFrame[] = []

  function snapshot(
    phase: FloydWarshallPhase,
    details: {
      pivotIndex?: number | null
      pivotNodeId?: string | null
      sourceNodeId?: string | null
      targetNodeId?: string | null
      previousDistance?: number | null
      candidateDistance?: number | null
      viaPathNodeIds?: readonly string[]
      viaPathEdgeIds?: readonly string[]
      hasNegativeCycle?: boolean
      negativeCycleNodeIds?: readonly string[]
    } = {},
  ) {
    frames.push({
      phase,
      nodeIds,
      pivotIndex: details.pivotIndex ?? null,
      pivotNodeId: details.pivotNodeId ?? null,
      sourceNodeId: details.sourceNodeId ?? null,
      targetNodeId: details.targetNodeId ?? null,
      previousDistance: details.previousDistance ?? null,
      candidateDistance: details.candidateDistance ?? null,
      // Rows are replaced via copy-on-write before any mutation, so shallow copy preserves immutability.
      distances: [...distances],
      next: [...next],
      viaPathNodeIds: details.viaPathNodeIds ?? [],
      viaPathEdgeIds: details.viaPathEdgeIds ?? [],
      updatedCount,
      hasNegativeCycle: details.hasNegativeCycle ?? false,
      negativeCycleNodeIds: details.negativeCycleNodeIds ?? [],
    })
  }

  snapshot('ready')

  for (let k = 0; k < n; k++) {
    const pivotNodeId = nodeIds[k]
    snapshot('pivot', { pivotIndex: k, pivotNodeId })

    // Check diagonal for negative cycles reachable via pivot k.
    const negativeCycleNodeIds: string[] = []
    for (let i = 0; i < n; i++) {
      const dik = distances[i][k]
      const dki = distances[k][i]
      if (Number.isFinite(dik) && Number.isFinite(dki)) {
        const diag = dik + dki
        if (diag < distances[i][i]) {
          distances[i] = [...distances[i]]
          distances[i][i] = diag
        }
      }
      if (distances[i][i] < 0) negativeCycleNodeIds.push(nodeIds[i])
    }

    if (negativeCycleNodeIds.length > 0) {
      snapshot('done', {
        pivotIndex: k,
        pivotNodeId,
        hasNegativeCycle: true,
        negativeCycleNodeIds,
      })
      return frames
    }

    for (let i = 0; i < n; i++) {
      if (i === k) continue
      const dik = distances[i][k]
      if (!Number.isFinite(dik)) continue

      for (let j = i + 1; j < n; j++) {
        if (j === k) continue
        const dkj = distances[k][j]
        if (!Number.isFinite(dkj)) continue

        const candidate = dik + dkj
        const previous = distances[i][j]
        if (candidate < previous) {
          distances[i] = [...distances[i]]
          distances[j] = [...distances[j]]
          distances[i][j] = candidate
          distances[j][i] = candidate

          next[i] = [...next[i]]
          next[j] = [...next[j]]
          next[i][j] = next[i][k]
          next[j][i] = next[j][k]

          updatedCount++
          const path = reconstructFloydPath(
            { nodeIds, next, hasNegativeCycle: false },
            edgeLookup,
            nodeIds[i],
            nodeIds[j],
          )
          snapshot('relax', {
            pivotIndex: k,
            pivotNodeId,
            sourceNodeId: nodeIds[i],
            targetNodeId: nodeIds[j],
            previousDistance: previous,
            candidateDistance: candidate,
            viaPathNodeIds: path.nodeIds,
            viaPathEdgeIds: path.edgeIds,
          })
        }
      }
    }
  }

  snapshot('done')
  return frames
}
