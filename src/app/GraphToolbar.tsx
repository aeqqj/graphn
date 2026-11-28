import { GraphRandomizer } from '../graph/editor/GraphRandomizer'
import type { EditTool } from '../graph/editor/use-graph-editor'
import type { RandomGraphOptions } from '../graph/model/random-graph'
import SettingsPanel from '../settings/SettingsPanel'
import type { GraphnSettings } from '../settings/settings'

type Props = {
  is3D: boolean
  settings: GraphnSettings
  nodeCount: number
  tool: EditTool
  paused: boolean
  showWeights: boolean
  randomize: (options: RandomGraphOptions) => void
  toggleView: () => void
  changeSettings: (settings: GraphnSettings) => void
  chooseTool: (tool: EditTool) => void
  togglePaused: () => void
  resetLayout: () => void
  fitGraph: () => void
  toggleWeights: () => void
}

function PauseIcon({ paused }: { paused: boolean }) {
  return paused ? (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">
      <path d="M8 5.8v12.4a1 1 0 0 0 1.5.86l9.3-6.2a1 1 0 0 0 0-1.72l-9.3-6.2A1 1 0 0 0 8 5.8Z" />
    </svg>
  ) : (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">
      <path d="M7 5.5A1.5 1.5 0 0 1 8.5 4h1A1.5 1.5 0 0 1 11 5.5v13A1.5 1.5 0 0 1 9.5 20h-1A1.5 1.5 0 0 1 7 18.5v-13Zm6 0A1.5 1.5 0 0 1 14.5 4h1A1.5 1.5 0 0 1 17 5.5v13a1.5 1.5 0 0 1-1.5 1.5h-1a1.5 1.5 0 0 1-1.5-1.5v-13Z" />
    </svg>
  )
}

function ResetIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path strokeLinecap="round" d="M4 12a8 8 0 1 0 2.34-5.66L4 8.68" /><path strokeLinecap="round" strokeLinejoin="round" d="M4 4v4.68h4.68" /></svg>
}

function FitIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path strokeLinecap="round" d="M8 4H5a1 1 0 0 0-1 1v3M16 4h3a1 1 0 0 1 1 1v3M8 20H5a1 1 0 0 1-1-1v-3M16 20h3a1 1 0 0 1 1-1v-3" /><circle cx="12" cy="12" r="3.5" /></svg>
}

export function GraphToolbar({
  is3D, settings, nodeCount, tool, paused, showWeights, randomize, toggleView,
  changeSettings, chooseTool, togglePaused, resetLayout, fitGraph, toggleWeights,
}: Props) {
  return (
    <div className="toolbar">
      <div className="graph-view" role="group" aria-label="Graph view">
        <img className="wordmark" src="/brand/graphn-logo-dark.svg" alt="graphn" width="373" height="98" />
        <div className="view-tools">
          <GraphRandomizer onGenerate={randomize} />
          <button className="tool-button label-button" type="button" aria-pressed={is3D} aria-label="3D view" onClick={toggleView}>3D</button>
          <SettingsPanel settings={settings} onChange={changeSettings} />
        </div>
      </div>
      <div className="canvas-tools" role="group" aria-label="Graph editing">
        <button className="tool-button label-button" type="button" aria-pressed={tool === 'add'} onClick={() => chooseTool(tool === 'add' ? null : 'add')}>Add node</button>
        <button className="tool-button label-button" type="button" aria-pressed={tool === 'connect'} disabled={nodeCount < 2}
          title={nodeCount < 2 ? 'Add at least two nodes to connect them' : 'Connect two nodes'}
          onClick={() => chooseTool(tool === 'connect' ? null : 'connect')}>Connect</button>
      </div>
      <div className="canvas-tools canvas-layout-tools" role="group" aria-label="Graph layout">
        <button className="tool-button" type="button" onClick={togglePaused} aria-label={paused ? 'Resume layout' : 'Pause layout'} title={`${paused ? 'Resume' : 'Pause'} layout · Space`}>
          <PauseIcon paused={paused} />
        </button>
        <button className="tool-button" type="button" onClick={resetLayout} aria-label="Reset layout" title="Reset layout · R">
          <ResetIcon />
        </button>
        <button className="tool-button" type="button" onClick={fitGraph} aria-label="Fit graph to view" title="Fit graph · F">
          <FitIcon />
        </button>
        <button className="tool-button text-button" type="button" onClick={toggleWeights} aria-pressed={showWeights} aria-label="Show edge weights" title="Toggle edge weights · W">
          w
        </button>
      </div>
    </div>
  )
}
