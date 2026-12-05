import type { GraphData, LinkObject, NodeObject } from 'force-graph'
import type { GraphModel, GraphNode } from '../model/graph'

export type ForceNode = GraphNode & NodeObject & { x: number; y: number; z?: number }
export type ForceLink = LinkObject<ForceNode> & { id: string; weight: number }

type ForceData = GraphData<ForceNode, ForceLink>
export type NodePlacement = { id: string; x: number; y: number; z?: number }

export function createForceData(graph: GraphModel, previous?: ForceData, placement?: NodePlacement | null, dimensions: 2 | 3 = 2): ForceData {
  const existing = new Map(previous?.nodes.map((node) => [node.id, node]))
  return {
    nodes: graph.nodes.map((node, index) => {
      const current = existing.get(node.id)
      if (current) return Object.assign(current, node)
      const angle = 2 * Math.PI * index / graph.nodes.length
      const placed = placement?.id === node.id ? placement : null
      return {
        ...node,
        x: placed?.x ?? 180 * Math.cos(angle),
        y: placed?.y ?? 180 * Math.sin(angle),
        ...(dimensions === 3 ? { z: placed?.z ?? (placed ? 0 : 90 * Math.sin(2 * angle)) } : {}),
      }
    }),
    links: graph.edges.map((edge) => ({ ...edge })),
  }
}

export function sameTopology(previous: GraphModel, next: GraphModel): boolean {
  return previous.nodes.length === next.nodes.length &&
    previous.nodes.every(({ id }, index) => next.nodes[index].id === id) &&
    previous.edges.length === next.edges.length &&
    previous.edges.every(({ id, source, target }, index) => {
      const edge = next.edges[index]
      return edge.id === id && edge.source === source && edge.target === target
    })
}
