import type { GraphNode } from '../../graph/model/graph'
import { formatDistance } from '../format-distance'
import type { FloydWarshallFrame } from './floyd-warshall'

const axisHeading = 'data-[axis=true]:bg-(--selection)! data-[axis=true]:text-(color:--iris)! data-[axis=true]:font-bold'

export function FloydWarshallMatrix({ nodes, frame }: { nodes: GraphNode[]; frame: FloydWarshallFrame }) {
  const { comparison } = frame
  return (
    <table className="graph-matrix border-t border-(--divider)">
      <caption className="sr-only">All-pairs distances. Rows are origins and columns are destinations.</caption>
      <thead><tr><td>From / To</td>{nodes.map(({ id, label }, to) => (
        <th scope="col" className={axisHeading} data-axis={to === comparison?.to} key={id}>{label}</th>
      ))}</tr></thead>
      <tbody>{frame.distances.map((row, from) => (
        <tr key={nodes[from].id}>
          <th scope="row" className={axisHeading} data-axis={from === comparison?.from}>{nodes[from].label}</th>
          {row.map((distance, to) => {
            const onAxis = from === comparison?.from || to === comparison?.to
            const target = from === comparison?.from && to === comparison?.to ? comparison.outcome : undefined
            const highlight = target === 'improved'
              ? 'bg-(--current-row)! text-(color:--gold)! font-bold inset-ring-2 inset-ring-(--gold)'
              : target ? 'bg-(--selection)! font-bold inset-ring-2 inset-ring-(--iris)'
              : onAxis ? 'bg-(--selection)!' : undefined
            return <td key={nodes[to].id} className={highlight} data-axis={onAxis} data-target={target}
              data-current={frame.negativeCycle && distance === -Infinity}>
              {formatDistance(distance)}
            </td>
          })}
        </tr>
      ))}</tbody>
    </table>
  )
}

export function FloydWarshallExplanation({ frame, nodes }: { frame: FloydWarshallFrame; nodes: GraphNode[] }) {
  if (frame.negativeCycle) return <p>Pairs that can pass through a negative cycle are marked −∞ because their cost can decrease without limit.</p>
  if (frame.complete) return <p>Every intermediate node has been tried. The matrix now shows the shortest distances; ∞ means no route exists.</p>
  if (frame.through === null) return <p>Start with 0 on the diagonal, direct edge weights for neighbors, and ∞ where there is no direct edge. Next, try routing through each node in turn.</p>

  const { from, to, previous, firstLeg, secondLeg, candidate, outcome } = frame.comparison
  const route = `${nodes[from].label} → ${nodes[frame.through].label} → ${nodes[to].label}`
  const current = formatDistance(previous)
  const result = formatDistance(candidate)
  return <>
    <p><strong>{route}:</strong> {formatDistance(firstLeg)} + {formatDistance(secondLeg)} = {result}. Current best: {current}.</p>
    <p>{outcome === 'unreachable' ? `At least one leg has no route. Keep ${current}.`
      : outcome === 'improved' ? `Shorter route found. Update ${current} → ${result}.`
      : candidate === previous ? `Same cost. Keep ${current}.` : `This route is longer. Keep ${current}.`}</p>
  </>
}
