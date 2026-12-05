import { useRef, useState } from 'react'
import type { GraphNode } from '../../graph/model/graph'
import { formatDistance } from '../format-distance'
import type { SearchFrame } from '../graph-algorithms'
import { InlineNodeRenameInput } from '../InlineNodeRenameInput'

type Props = {
  nodes: GraphNode[]
  frame: SearchFrame
  name: (id: string) => string
  onRenameNode: (id: string, label: string) => boolean
}

export function DijkstraDetails({ nodes, frame, name, onRenameNode }: Props) {
  const [editingId, setEditingId] = useState<string | null>(null)
  const buttonRefs = useRef(new Map<string, HTMLButtonElement>())
  const settled = new Set(frame.visited)
  const activeEditingId = editingId && nodes.some(({ id }) => id === editingId) ? editingId : null

  return (
    <>
      <table className="graph-matrix border-t border-(--divider)">
        <caption className="sr-only">Distances from the start node</caption>
        <thead><tr><th scope="col">Node</th><th scope="col">Distance</th><th scope="col">Via</th><th scope="col">Status</th></tr></thead>
        <tbody>{nodes.map(({ id, label }) => {
          const distance = frame.distances?.get(id)
          const parent = frame.parents.get(id)
          const status = settled.has(id) ? 'Settled' : distance !== undefined ? 'Tentative' : frame.complete ? 'Unreachable' : 'Unreached'
          const active = frame.activeNodeId === id
          return <tr key={id} data-active={active} className="data-[active=true]:[&>*]:bg-(--selection)!">
            <th scope="row" className={active ? 'text-(color:--iris)! inset-shadow-[2px_0_var(--selection-border)]' : undefined}>
              {activeEditingId === id ? (
                <InlineNodeRenameInput
                  initialValue={label}
                  ariaLabel={`Rename node ${label}`}
                  onCommit={(value) => { onRenameNode(id, value); setEditingId(null) }}
                  onCancel={() => {
                    setEditingId(null)
                    requestAnimationFrame(() => buttonRefs.current.get(id)?.focus())
                  }}
                />
              ) : (
                <button
                  ref={(el) => { if (el) buttonRefs.current.set(id, el); else buttonRefs.current.delete(id) }}
                  type="button"
                  className="group inline-flex max-w-full cursor-pointer items-center gap-1.5 rounded-[2px] text-left font-medium text-inherit hover:text-(color:--text) focus-visible:outline-1 focus-visible:outline-(--iris)"
                  aria-label={`Rename node ${label}`}
                  title="Click to rename node"
                  onClick={() => setEditingId(id)}
                >
                  <span>{label}</span>
                  <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"
                    className="size-3 shrink-0 opacity-40 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                    <path d="M11.5 2.5a1.4 1.4 0 0 1 2 2L5 13l-3 .75L2.75 11Z" />
                  </svg>
                </button>
              )}
            </th>
            <td>{formatDistance(distance ?? Infinity)}</td>
            <td>{parent ? name(parent.nodeId) : '—'}</td>
            <td>{status}</td>
          </tr>
        })}</tbody>
      </table>
      <p className="border-t border-(--divider) px-[14px] py-2 text-(length:--ui-caption) text-(color:--subtle)">
        Click any node name to rename it.
      </p>
    </>
  )
}
