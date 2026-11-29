import type { GraphAlgorithm } from './graph-algorithms'
import type { MstAlgorithm } from './mst/mst'

export type AlgorithmMode = 'explore' | MstAlgorithm | GraphAlgorithm

export const algorithmLabels: Record<AlgorithmMode, string> = {
  explore: 'Explore',
  bfs: 'BFS',
  dfs: 'DFS',
  dijkstra: 'Dijkstra',
  'dijkstra-paper': 'Dijkstra Paper',
  'floyd-warshall': 'Floyd–Warshall',
  kruskal: 'Kruskal',
  prim: 'Prim',
}

export const algorithmGroups = [
  { label: 'Traversal', modes: ['bfs', 'dfs'] },
  { label: 'Shortest paths', modes: ['dijkstra', 'dijkstra-paper', 'floyd-warshall'] },
  { label: 'Spanning trees', modes: ['kruskal', 'prim'] },
] as const

export function needsStartNode(mode: AlgorithmMode) {
  return mode === 'prim' || mode === 'bfs' || mode === 'dfs' || mode === 'dijkstra' || mode === 'dijkstra-paper'
}
