import type { GraphModel } from '../graph/model/graph.ts'
import { buildAdjacency } from './adjacency.ts'
import { buildDijkstraTimeline } from './dijkstra/dijkstra.ts'
import { buildDijkstraPaperTimeline } from './dijkstra-paper/dijkstra-paper.ts'

export type SearchAlgorithm = 'bfs' | 'dfs' | 'dijkstra' | 'dijkstra-paper'
export type GraphAlgorithm = SearchAlgorithm | 'floyd-warshall'

export type SearchParent = { nodeId: string; edgeId: string }

export type SearchFrame = {
  activeNodeId: string | null
  visited: readonly string[]
  frontier: readonly string[]
  parents: ReadonlyMap<string, SearchParent>
  distances?: ReadonlyMap<string, number>
  complete: boolean
}

export function buildSearchTimeline(graph: GraphModel, algorithm: SearchAlgorithm, start: string | null): { frames: SearchFrame[]; error?: string } {
  if (algorithm === 'dijkstra') return buildDijkstraTimeline(graph, start)
  if (algorithm === 'dijkstra-paper') return buildDijkstraPaperTimeline(graph, start)
  const frames: SearchFrame[] = []
  if (start === null || !graph.nodes.some(({ id }) => id === start)) return { frames }

  const adjacency = buildAdjacency(graph)
  const parents = new Map<string, SearchParent>()
  const visited = new Set<string>()

  function snapshot(activeNodeId: string | null, frontier: readonly string[], complete = false) {
    frames.push({ activeNodeId, visited: [...visited], frontier, parents: new Map(parents), complete })
  }

  snapshot(null, [start])
  if (algorithm === 'dfs') {
    const stack = [{ id: start, next: 0 }]
    visited.add(start)
    snapshot(start, [start])
    while (stack.length) {
      const top = stack[stack.length - 1]
      const neighbor = adjacency.get(top.id)![top.next++]
      if (!neighbor) {
        stack.pop()
        continue
      }
      const { nodeId, edgeId } = neighbor
      if (visited.has(nodeId)) continue
      visited.add(nodeId)
      parents.set(nodeId, { nodeId: top.id, edgeId })
      stack.push({ id: nodeId, next: 0 })
      snapshot(nodeId, stack.map(({ id }) => id))
    }
  } else {
    const queue = [start]
    for (let next = 0; next < queue.length; next++) {
      const id = queue[next]
      visited.add(id)
      for (const { nodeId, edgeId } of adjacency.get(id)!) {
        if (visited.has(nodeId) || parents.has(nodeId)) continue
        queue.push(nodeId)
        parents.set(nodeId, { nodeId: id, edgeId })
      }
      snapshot(id, queue.slice(next + 1))
    }
  }
  snapshot(null, [], true)
  return { frames }
}
