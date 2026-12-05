import type { GraphModel } from './graph'
import { GROUP_COLORS } from '../graph-colors.ts'

function nodeLabel(index: number): string {
  let label = ''
  for (let n = index; n > 0; n = Math.floor((n - 1) / 26)) {
    label = String.fromCharCode(65 + (n - 1) % 26) + label
  }
  return label
}

export function addNode(graph: GraphModel): GraphModel {
  const ids = new Set(graph.nodes.map(({ id }) => id))
  const labels = new Set(graph.nodes.map(({ label }) => label.toUpperCase()))
  let index = 1
  while (ids.has(`node-${index}`) || labels.has(nodeLabel(index))) index++

  const node = { id: `node-${index}`, label: nodeLabel(index), group: 'blue', accent: GROUP_COLORS.blue }
  return { ...graph, nodes: [...graph.nodes, node] }
}

/** Returns null for an invalid weight, unknown endpoint, self-loop, or duplicate edge. */
export function addEdge(graph: GraphModel, source: string, target: string, weight: number): GraphModel | null {
  if (!Number.isFinite(weight) || source === target) return null
  if (!graph.nodes.some((node) => node.id === source) || !graph.nodes.some((node) => node.id === target)) {
    return null
  }
  if (graph.edges.some((edge) =>
    (edge.source === source && edge.target === target) || (edge.source === target && edge.target === source),
  )) return null

  const ids = new Set(graph.edges.map(({ id }) => id))
  let index = 1
  while (ids.has(`edge-${index}`)) index++

  return { ...graph, edges: [...graph.edges, { id: `edge-${index}`, source, target, weight }] }
}

/** Returns null for a blank label or unknown node ID. */
export function renameNode(graph: GraphModel, id: string, label: string): GraphModel | null {
  const trimmed = label.trim()
  const current = graph.nodes.find((node) => node.id === id)
  if (!trimmed || !current) return null
  if (current.label === trimmed) return graph
  return { ...graph, nodes: graph.nodes.map((node) => node.id === id ? { ...node, label: trimmed } : node) }
}

/** Returns null for a non-finite weight or unknown edge ID. */
export function setEdgeWeight(graph: GraphModel, id: string, weight: number): GraphModel | null {
  if (!Number.isFinite(weight) || !graph.edges.some((edge) => edge.id === id)) return null
  return { ...graph, edges: graph.edges.map((edge) => edge.id === id ? { ...edge, weight } : edge) }
}

/** Removes the node and its incident edges, or returns null for an unknown ID. */
export function deleteNode(graph: GraphModel, id: string): GraphModel | null {
  if (!graph.nodes.some((node) => node.id === id)) return null
  return {
    ...graph,
    nodes: graph.nodes.filter((node) => node.id !== id),
    edges: graph.edges.filter((edge) => edge.source !== id && edge.target !== id),
  }
}

/** Returns null for an unknown edge ID. */
export function deleteEdge(graph: GraphModel, id: string): GraphModel | null {
  if (!graph.edges.some((edge) => edge.id === id)) return null
  return { ...graph, edges: graph.edges.filter((edge) => edge.id !== id) }
}
