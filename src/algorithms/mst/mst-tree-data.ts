import type { GraphData } from 'force-graph'
import type { ForceLink, ForceNode } from '../../graph/rendering/force-data'
import type { GraphEdge, GraphNode } from '../../graph/model/graph'

export type TreeData = GraphData<ForceNode, ForceLink>
export const TREE_LINK_LENGTH = 46

export function updateTreeData(models: ReadonlyMap<string, GraphNode>, edges: readonly GraphEdge[],
  root: string | null, previous: TreeData, componentRootIds: readonly string[] = [], includeAllNodes = false): TreeData {
  const reached = new Set(edges.flatMap(({ source, target }) => [source, target]))
  if (root !== null) reached.add(root)
  for (const id of componentRootIds) reached.add(id)
  if (includeAllNodes) for (const id of models.keys()) reached.add(id)
  if (previous.links.length === edges.length && previous.links.every(({ id }, i) => id === edges[i].id)
    && previous.nodes.length === reached.size && previous.nodes.every(({ id }) => reached.has(id))) return previous

  const nodes = new Map(previous.nodes.filter(({ id }) => reached.has(id)).map((node) => [node.id, node]))
  const clearance = (x: number, y: number) => {
    let distance = Infinity
    for (const node of nodes.values()) distance = Math.min(distance, Math.hypot(node.x - x, node.y - y))
    return distance
  }

  function seed(id: string, neighbor?: ForceNode) {
    let x = 0, y = 0
    if (neighbor) {
      // Keep the new node one link-length away, on the least crowded side of its neighbor.
      let best = -1
      for (let i = 0; i < 12; i++) {
        const angle = Math.PI * 2 * (i / 12 + nodes.size * 0.381966)
        const nextX = neighbor.x + TREE_LINK_LENGTH * Math.cos(angle)
        const nextY = neighbor.y + TREE_LINK_LENGTH * Math.sin(angle)
        const space = clearance(nextX, nextY)
        if (space > best) {
          x = nextX
          y = nextY
          best = space
        }
      }
    } else {
      // An edge whose endpoints are both new starts a separate tree in open space.
      for (let i = 1; clearance(x, y) < 50; i++) {
        const angle = i * Math.PI * 2 * 0.381966
        const radius = 40 * Math.sqrt(i)
        x = radius * Math.cos(angle)
        y = radius * Math.sin(angle)
      }
    }
    const node = { ...models.get(id)!, x, y }
    nodes.set(id, node)
    return node
  }

  if (root !== null && !nodes.has(root)) seed(root)
  for (const id of componentRootIds) if (!nodes.has(id)) seed(id)
  for (const { source, target } of edges) {
    const from = nodes.get(source) ?? seed(source, nodes.get(target))
    if (!nodes.has(target)) seed(target, from)
  }
  for (const id of reached) if (!nodes.has(id)) seed(id)
  // The force renderer replaces link endpoints with node objects; do not mutate the model.
  return { nodes: [...nodes.values()], links: edges.map((edge) => ({ ...edge })) }
}
