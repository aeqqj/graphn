import { GraphRandomizer } from '../graph/editor/GraphRandomizer'
import type { EditTool } from '../graph/editor/use-graph-editor'
import type { RandomGraphOptions } from '../graph/model/random-graph'
import SettingsPanel from '../settings/SettingsPanel'
import type { GraphnSettings } from '../settings/settings'

type ToolbarProps = {
  is3D: boolean
  settings: GraphnSettings
  nodeCount: number
  tool: EditTool
  randomize: (options: RandomGraphOptions) => void
  changeView: (is3D: boolean) => void
  changeSettings: (settings: GraphnSettings) => void
  chooseTool: (tool: EditTool) => void
  layout: LayoutProps
}

type LayoutProps = {
  paused: boolean
  showWeights: boolean
  togglePaused: () => void
  resetLayout: () => void
  zoomGraph: (step: -1 | 1) => void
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

function ZoomIcon({ inward }: { inward: boolean }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
    <path d={inward ? 'M6 12h12M12 6v12' : 'M6 12h12'} />
  </svg>
}

export function GraphToolbar({
  is3D, settings, nodeCount, tool, randomize, changeView, changeSettings, chooseTool, layout,
}: ToolbarProps) {
  return (
    <header className="toolbar">
      <img className="wordmark" src="/brand/graphn-logo-dark.svg?v=2" alt="graphn" width="381" height="98" />
      <div className="view-tools">
        <div className="workspace-segments" role="group" aria-label="Graph view">
          <button className="tool-button label-button" type="button" aria-pressed={!is3D} aria-label="2D view" onClick={() => changeView(false)}>2D</button>
          <button className="tool-button label-button" type="button" aria-pressed={is3D} aria-label="3D view" onClick={() => changeView(true)}>3D</button>
        </div>
        <SettingsPanel settings={settings} onChange={changeSettings} />
      </div>
      <div className="canvas-tools" role="group" aria-label="Graph editing">
        <GraphRandomizer onGenerate={randomize} />
        <button className="tool-button label-button" type="button" aria-label="Add node" aria-pressed={tool === 'add'} onClick={() => chooseTool(tool === 'add' ? null : 'add')}>
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
          <span>Add<span className="wide-tool-label"> node</span></span>
        </button>
        <button className="tool-button label-button" type="button" aria-pressed={tool === 'connect'} disabled={nodeCount < 2}
          title={nodeCount < 2 ? 'Add at least two nodes to connect them' : 'Connect two nodes'}
          onClick={() => chooseTool(tool === 'connect' ? null : 'connect')}>
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><circle cx="6.5" cy="17.5" r="2.5" /><circle cx="17.5" cy="6.5" r="2.5" /><path d="m8.3 15.7 7.4-7.4" /></svg>
          Connect
        </button>
      </div>
      <GraphLayoutTools {...layout} />
    </header>
  )
}

function GraphLayoutTools({ paused, showWeights, togglePaused, resetLayout, zoomGraph, fitGraph, toggleWeights }: LayoutProps) {
  const pauseLabel = paused ? 'Resume layout' : 'Pause layout'
  return (
    <div className="canvas-layout-tools" role="group" aria-label="Canvas controls">
      <div className="canvas-action-group" role="group" aria-label="Layout">
        <button className="tool-button" type="button" onClick={togglePaused} aria-label={pauseLabel} title={`${pauseLabel} · Space`}>
          <PauseIcon paused={paused} />
        </button>
        <button className="tool-button" type="button" onClick={resetLayout} aria-label="Reset layout" title="Reset layout · R">
          <ResetIcon />
        </button>
      </div>
      <div className="canvas-action-group" role="group" aria-label="Zoom">
        <button className="tool-button" type="button" onClick={() => zoomGraph(-1)} aria-label="Zoom out" title="Zoom out">
          <ZoomIcon inward={false} />
        </button>
        <button className="tool-button" type="button" onClick={() => zoomGraph(1)} aria-label="Zoom in" title="Zoom in">
          <ZoomIcon inward />
        </button>
        <button className="tool-button" type="button" onClick={fitGraph} aria-label="Fit graph to view" title="Fit graph · F">
          <FitIcon />
        </button>
      </div>
      <button className="tool-button label-button weights-button" type="button" onClick={toggleWeights} aria-pressed={showWeights} aria-label="Show edge weights" title="Edge weights · W">
        <span className="weights-symbol" aria-hidden="true">#</span><span className="weights-label">Weights</span>
      </button>
    </div>
  )
}
