import type ForceGraph from 'force-graph'
import type { ForceLink, ForceNode } from './force-data'

export function configure2DPhysics(view: ForceGraph<ForceNode, ForceLink>) {
  view
    // A nonzero alpha floor can stop a cooled drag before its alpha target takes effect.
    .d3AlphaMin(0)
    .d3AlphaDecay(0.065)
    .d3VelocityDecay(0.52)
    .cooldownTime(1350)
  view.d3Force('center', null)
  // Keep the native link strength and charge-based spacing (no separate collision force).
  view.d3Force('link')?.distance(145)
  view.d3Force('charge')?.strength(-260)
}
