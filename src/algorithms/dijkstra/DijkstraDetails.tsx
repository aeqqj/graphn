import type { GraphNode } from '../../graph/model/graph'
import { formatDistance } from '../format-distance'
import type { SearchFrame } from '../graph-algorithms'

export function DijkstraDetails({ nodes, frame, name }: { nodes: GraphNode[]; frame: SearchFrame; name: (id: string) => string }) {
  const settled = new Set(frame.visited)
  return (
    <table className="graph-matrix border-t border-(--divider)">
      <caption className="sr-only">Distances from the start node</caption>
      <thead><tr><th scope="col">Node</th><th scope="col">Distance</th><th scope="col">Via</th><th scope="col">Status</th></tr></thead>
      <tbody>{nodes.map(({ id, label }) => {
        const distance = frame.distances?.get(id)
        const parent = frame.parents.get(id)
        const status = settled.has(id) ? 'Settled' : distance !== undefined ? 'Tentative' : frame.complete ? 'Unreachable' : 'Unreached'
        const active = frame.activeNodeId === id
        return <tr key={id} data-active={active} className="data-[active=true]:[&>*]:bg-(--selection)!">
          <th scope="row" className={active ? 'text-(color:--iris)! inset-shadow-[2px_0_var(--selection-border)]' : undefined}>{label}</th>
          <td>{formatDistance(distance ?? Infinity)}</td>
          <td>{parent ? name(parent.nodeId) : '—'}</td>
          <td>{status}</td>
        </tr>
      })}</tbody>
    </table>
  )
}
