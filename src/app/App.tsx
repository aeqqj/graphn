import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react'
import { AlgorithmControls } from '../algorithms/AlgorithmControls'
import { AlgorithmInspector } from '../algorithms/AlgorithmInspector'
import { needsStartNode, type AlgorithmMode } from '../algorithms/algorithm-modes'
import { MstDetails, MstInspector } from '../algorithms/mst/MstInspector'
import type { PanelKind } from '../algorithms/mst/panel-size'
import { useMstSession } from '../algorithms/mst/use-mst-session'
import { useGraphAlgorithm } from '../algorithms/use-graph-algorithm'
import { GraphEditorDialog } from '../graph/editor/GraphEditorDialog'
import { useGraphEditor } from '../graph/editor/use-graph-editor'
import type { GraphModel } from '../graph/model/graph'
import { renameNode } from '../graph/model/graph-editing'
import { generateRandomGraph, type RandomGraphOptions } from '../graph/model/random-graph'
import { GraphCanvas, type GraphCanvasProps } from '../graph/rendering/GraphCanvas'
import { GraphCanvas3D } from '../graph/rendering/GraphCanvas3D'
import { FONT_FAMILIES, loadSettings, saveSettings, type GraphnSettings } from '../settings/settings'
import { GraphToolbar } from './GraphToolbar'

function App() {
  const [settings, setSettings] = useState(loadSettings)
  const changeSettings = (next: GraphnSettings) => {
    setSettings(next)
    saveSettings(next)
  }
  const interfaceFonts = FONT_FAMILIES[settings.interfaceFont]
  const labelFonts = useMemo(() => ({
    ...FONT_FAMILIES[settings.labelFont],
    nodeLabelScale: settings.nodeLabelSize / 100,
    edgeWeightScale: settings.edgeWeightSize / 100,
  }), [settings.labelFont, settings.nodeLabelSize, settings.edgeWeightSize])
  const uiStyle = {
    '--ui-font': interfaceFonts.text,
    '--ui-numbers': interfaceFonts.numbers,
    '--ui-scale': settings.uiScale,
  } as CSSProperties

  const [graph, updateGraph] = useState<GraphModel>(() => generateRandomGraph({ nodeCount: 8, density: 35 }))
  const [graphRun, setGraphRun] = useState(0)
  const [mode, setMode] = useState<AlgorithmMode>('explore')
  const [startNodeId, setStartNodeId] = useState<string | null>(null)
  const [treeOpen, setTreeOpen] = useState(true)
  const [resizePriority, setResizePriority] = useState<PanelKind>('tree')
  const panelResize = { kind: resizePriority, set: setResizePriority }
  const mstMode = mode === 'kruskal' || mode === 'prim' ? mode : null
  const graphAlgorithm = mode === 'explore' || mode === 'kruskal' || mode === 'prim' ? null : mode
  const mst = useMstSession(graph, settings.playbackSpeed, mstMode, startNodeId)
  const analysis = useGraphAlgorithm(graph, graphAlgorithm, startNodeId, settings.playbackSpeed)
  const { frames, frameIndex, previewRun, primComparison } = mst

  const changeStart = (id: string | null) => {
    setStartNodeId(id)
    mst.playback.restart()
    analysis.playback.restart()
  }
  const [is3D, setIs3D] = useState(false)
  const [viewMessage, setViewMessage] = useState('')
  const [paused, setPaused] = useState(false)
  const [weightVisibility, setWeightVisibility] = useState<boolean | null>(null)
  const [resetSignal, setResetSignal] = useState(0)
  const [fitSignal, setFitSignal] = useState(0)
  const [zoomStep, setZoomStep] = useState(0)
  const usesWeights = mode === 'dijkstra' || mode === 'dijkstra-paper' || mode === 'floyd-warshall'
  const showWeights = weightVisibility ?? usesWeights
  const toggleWeights = useCallback(() => setWeightVisibility((value) => !(value ?? usesWeights)), [usesWeights])
  const togglePaused = useCallback(() => {
    setPaused((value) => !value)
  }, [])
  const resetLayout = useCallback(() => {
    setResetSignal((value) => value + 1)
  }, [])
  const setGraph = (next: GraphModel) => {
    changeStart(null)
    updateGraph(next)
  }
  const renameGraphNode = (id: string, label: string) => {
    const next = renameNode(graph, id, label)
    if (!next) return false
    updateGraph(next)
    return true
  }
  const editor = useGraphEditor({
    graph,
    setGraph,
    onRenameNode: renameGraphNode,
    showEdgeWeights: () => setWeightVisibility(true),
    onChooseStart: needsStartNode(mode) && startNodeId === null && !analysis.error ? changeStart : undefined,
  })
  const { choosingStart, clearEditor, chooseTool } = editor

  const randomize = (options: RandomGraphOptions) => {
    setGraph(generateRandomGraph(options))
    setGraphRun((run) => run + 1)
    editor.resetEditor()
    setViewMessage('')
  }

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return
      if (event.key === 'Escape') {
        clearEditor()
        return
      }
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return
      if (event.key === ' ' && !(event.target instanceof HTMLElement && event.target.closest('button, .simulation-panel-scroll'))) {
        event.preventDefault()
        togglePaused()
      }
      if (event.key.toLowerCase() === 'r') resetLayout()
      if (event.key.toLowerCase() === 'f') setFitSignal((value) => value + 1)
      if (event.key.toLowerCase() === 'w') toggleWeights()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [clearEditor, resetLayout, togglePaused, toggleWeights])

  const canvasProps: GraphCanvasProps = {
    graph, algorithmHighlights: mstMode ? mst.algorithmHighlights : analysis.highlights,
    paused, showWeights, labelFonts, resetSignal, fitSignal, zoomStep,
    ...editor.canvas,
  }

  return (
    <main className="app-shell" style={uiStyle}>
      <div className="graph-workspace" data-mode={mode}>
        <div className="canvas-controls">
          <GraphToolbar is3D={is3D} settings={settings} tool={editor.tool}
            layout={{
              paused, showWeights, togglePaused, resetLayout, toggleWeights,
              zoomGraph: (step) => setZoomStep((value) => value + step),
              fitGraph: () => setFitSignal((value) => value + 1),
            }}
            randomize={randomize} changeView={(next) => {
              setIs3D(next)
              setViewMessage('')
            }} changeSettings={changeSettings} chooseTool={chooseTool} />
          <GraphEditorDialog {...editor.dialog} />
          {viewMessage && <p className="editor-row" role="status">{viewMessage}</p>}
        </div>

        <section className="graph-viewport" aria-labelledby="graph-heading">
          <h1 id="graph-heading" className="sr-only">Graph</h1>
          <div className="canvas-body">
            {is3D ? (
              <GraphCanvas3D key={graphRun} {...canvasProps} onUnavailable={() => {
                setIs3D(false)
                setViewMessage('3D is unavailable. Switched back to 2D.')
              }} />
            ) : <GraphCanvas key={graphRun} {...canvasProps} />}
            {(mstMode || graphAlgorithm) && (
              <div className="canvas-overlays" data-resize-priority={mstMode ? resizePriority : undefined}>
                {mstMode && <>
                  <MstInspector graph={graph} algorithm={mstMode} startNodeId={startNodeId}
                    frames={frames} index={frameIndex} playing={mst.playback.playing} previewRun={previewRun} primComparison={primComparison}
                    labelFonts={labelFonts} open={treeOpen} onOpenChange={setTreeOpen} resizePriority={panelResize} />
                  <MstDetails graph={graph} algorithm={mstMode} frames={frames} index={frameIndex}
                    previewRun={previewRun} primComparison={primComparison} resizePriority={panelResize} />
                </>}
                {graphAlgorithm && <AlgorithmInspector graph={graph} algorithm={graphAlgorithm} playback={analysis.playback}
                  error={analysis.error} searchFrame={analysis.searchFrame} matrixFrame={analysis.matrixFrame}
                  onRenameNode={renameGraphNode} />}
              </div>
            )}
          </div>
          <div className="canvas-footer">
            <div className="graph-counts" role="group" aria-label="Graph size">
              <span><strong>{graph.nodes.length}</strong> {graph.nodes.length === 1 ? 'node' : 'nodes'}</span>
              <span><strong>{graph.edges.length}</strong> {graph.edges.length === 1 ? 'edge' : 'edges'}</span>
            </div>
            <div className="canvas-notes">
              <p id="canvas-help" className="canvas-help" data-prompt={choosingStart || !!analysis.error}>
                {analysis.error ? 'Dijkstra needs nonnegative weights.' : choosingStart ? 'Pick a start node.' : is3D
                   ? 'Hold a node still to connect · Drag to orbit or move nodes · Scroll to zoom'
                   : 'Hold a node still to connect · Drag to pan or move nodes · Scroll to zoom'}
              </p>
            </div>
          </div>
        </section>
      </div>
      <AlgorithmControls nodes={graph.nodes} mode={mode} startNodeId={startNodeId} startDisabled={!!analysis.error}
        playback={mstMode ? mst.playback : analysis.playback} forwardLabel={mstMode ? mst.forwardLabel : undefined}
        playbackSpeed={settings.playbackSpeed} onPlaybackSpeedChange={(playbackSpeed) => changeSettings({ ...settings, playbackSpeed })}
        treeOpen={treeOpen} onModeChange={(next) => {
        changeStart(null)
        setMode(next)
        if (!mstMode) setTreeOpen(true)
        if (next !== 'explore') chooseTool(null)
      }} onStartChange={(id) => {
        changeStart(id)
        chooseTool(null)
      }} toggleTree={mstMode ? () => setTreeOpen(!treeOpen) : undefined} />
    </main>
  )
}

export default App
