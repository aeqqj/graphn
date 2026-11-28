import { GROUP_COLORS } from '../graph-colors.ts'

export type GraphNode = {
  id: string
  label: string
  group: string
  accent: string
}

export type GraphEdge = {
  id: string
  source: string
  target: string
  weight: number
}

export type GraphModel = {
  nodes: GraphNode[]
  edges: GraphEdge[]
}

/** A small, connected, weighted graph used as the initial simulation fixture. */
export const demoGraph: GraphModel = {
  nodes: [
    { id: 'a', label: 'A', group: 'blue', accent: GROUP_COLORS.blue },
    { id: 'b', label: 'B', group: 'teal', accent: GROUP_COLORS.teal },
    { id: 'c', label: 'C', group: 'yellow', accent: GROUP_COLORS.yellow },
    { id: 'd', label: 'D', group: 'pink', accent: GROUP_COLORS.pink },
    { id: 'e', label: 'E', group: 'blue', accent: GROUP_COLORS.blue },
    { id: 'f', label: 'F', group: 'teal', accent: GROUP_COLORS.teal },
    { id: 'g', label: 'G', group: 'yellow', accent: GROUP_COLORS.yellow },
    { id: 'h', label: 'H', group: 'pink', accent: GROUP_COLORS.pink },
  ],
  edges: [
    { id: 'ab', source: 'a', target: 'b', weight: 4 },
    { id: 'ac', source: 'a', target: 'c', weight: 7 },
    { id: 'bc', source: 'b', target: 'c', weight: 2 },
    { id: 'bd', source: 'b', target: 'd', weight: 6 },
    { id: 'cd', source: 'c', target: 'd', weight: 3 },
    { id: 'ce', source: 'c', target: 'e', weight: 5 },
    { id: 'de', source: 'd', target: 'e', weight: 8 },
    { id: 'df', source: 'd', target: 'f', weight: 4 },
    { id: 'ef', source: 'e', target: 'f', weight: 1 },
    { id: 'eg', source: 'e', target: 'g', weight: 6 },
    { id: 'fg', source: 'f', target: 'g', weight: 3 },
    { id: 'gh', source: 'g', target: 'h', weight: 2 },
    { id: 'ha', source: 'h', target: 'a', weight: 5 },
  ],
}
