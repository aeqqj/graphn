import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { GraphEditorDialog } from '../graph/editor/GraphEditorDialog'
import { useGraphEditor } from '../graph/editor/use-graph-editor'
import type { GraphModel } from '../graph/model/graph'
import { generateRandomGraph, type RandomGraphOptions } from '../graph/model/random-graph'
import { GraphCanvas, type GraphCanvasProps } from '../graph/rendering/GraphCanvas'
import { GraphCanvas3D } from '../graph/rendering/GraphCanvas3D'
import { DijkstraDetails, DijkstraInspector } from '../dijkstra/DijkstraInspector'
import { FloydWarshallDetails, FloydWarshallInspector } from '../floyd-warshall/FloydWarshallInspector'
import { MstControls } from '../mst/MstControls'
import { MstDetails, MstInspector } from '../mst/MstInspector'
import type { PanelSize } from '../mst/panel-size'
import { useMstSession } from '../mst/use-mst-session'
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
  const [treeOpen, setTreeOpen] = useState(true)
  const [dockSize, setDockSize] = useState<PanelSize | null>(null)
  const mst = useMstSession(graph, settings.playbackSpeed)
  const { algorithm, startNodeId, goalNodeId, frames, dijkstraFrames, floydFrames, negativeWeights, mstIndex, frameIndex, playing, previewRun, primComparison, mstHighlights, changeStart, changeGoal, setStartNodeId, setGoalNodeId } = mst

  const [is3D, setIs3D] = useState(false)
  const [viewMessage, setViewMessage] = useState('')
  const [paused, setPaused] = useState(false)
  const [showWeights, setShowWeights] = useState(false)
  const [resetSignal, setResetSignal] = useState(0)
  const [fitSignal, setFitSignal] = useState(0)
  const setGraph = (next: GraphModel) => {
    changeStart(null)
    setGoalNodeId(null)
    updateGraph(next)
  }
  const editor = useGraphEditor({
    graph,
    setGraph,
    showEdgeWeights: () => setShowWeights(true),
    onChooseStart: (algorithm === 'prim' || (algorithm === 'dijkstra' && !negativeWeights)) && startNodeId === null ? changeStart : undefined,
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
      if (event.key === 'Escape') {
        clearEditor()
        return
      }
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement ||
          event.target instanceof HTMLSelectElement) return
      if (event.key === ' ' && !(event.target instanceof HTMLElement && event.target.closest('button, .mst-details-scroll'))) {
        event.preventDefault()
        setPaused((value) => !value)
      }
      if (event.key.toLowerCase() === 'r') setResetSignal((value) => value + 1)
      if (event.key.toLowerCase() === 'f') setFitSignal((value) => value + 1)
      if (event.key.toLowerCase() === 'w') setShowWeights((value) => !value)
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [clearEditor])

  const canvasProps: GraphCanvasProps = {
    graph, mstHighlights, paused, showWeights, labelFonts, resetSignal, fitSignal,
    ...editor.canvas,
  }

  return (
    <main className={`app-shell${algorithm !== 'explore' ? ' has-mst-panels' : ''}`} style={uiStyle}>
      <div className={`graph-workspace${algorithm !== 'explore' && treeOpen ? ' has-mst-tree' : ''}`}
        style={dockSize ? { '--dock-width': `${dockSize.width}px`, '--dock-height': `${dockSize.height}px` } as CSSProperties : undefined}>
        {is3D ? (
          <GraphCanvas3D key={graphRun} {...canvasProps} onUnavailable={() => {
            setIs3D(false)
            setViewMessage('3D is unavailable. Switched back to 2D.')
          }} />
        ) : <GraphCanvas key={graphRun} {...canvasProps} />}

        <div className="canvas-controls">
          <GraphToolbar is3D={is3D} settings={settings} nodeCount={graph.nodes.length} tool={editor.tool}
            paused={paused} showWeights={showWeights} randomize={randomize} toggleView={() => {
              setIs3D(!is3D)
              setViewMessage('')
            }} changeSettings={changeSettings} chooseTool={chooseTool}
            togglePaused={() => setPaused((value) => !value)} resetLayout={() => setResetSignal((value) => value + 1)}
            fitGraph={() => setFitSignal((value) => value + 1)} toggleWeights={() => setShowWeights((value) => !value)} />
          <GraphEditorDialog {...editor.dialog} />
          {viewMessage && <p className="editor-row" role="status">{viewMessage}</p>}
        </div>

        <div className="canvas-footer">
          <p id="canvas-help" className="canvas-help">
            {choosingStart ? `Click a node to start ${algorithm === 'dijkstra' ? 'Dijkstra' : 'Prim'}.` : is3D ? 'click to edit · drag nodes to move · drag empty space to orbit · scroll to zoom' :
              'click nodes or edges to edit · drag to move · scroll to zoom'}
          </p>
        </div>
        {algorithm !== 'explore' && (
          <div className="mst-docks">
            <aside id="mst-inspector" className="mst-inspector"
              aria-label={algorithm === 'floyd-warshall' ? 'All-pairs distance matrix' : algorithm === 'dijkstra' ? 'Shortest-path tree' : 'Minimum spanning tree'}
              hidden={!treeOpen}>
              {treeOpen && (algorithm === 'floyd-warshall' ? (
                <FloydWarshallInspector graph={graph} frames={floydFrames} index={mstIndex} playing={playing}
                  fromNodeId={startNodeId} toNodeId={goalNodeId}
                  onSelectPair={(fromId, toId) => { setStartNodeId(fromId); setGoalNodeId(toId) }} />
              ) : algorithm === 'dijkstra' ? (
                <DijkstraInspector graph={graph} startNodeId={startNodeId} goalNodeId={goalNodeId}
                  frames={dijkstraFrames} index={mstIndex} playing={playing} previewRun={previewRun}
                  labelFonts={labelFonts} negativeWeights={negativeWeights} />
              ) : (
                <MstInspector graph={graph} algorithm={algorithm} startNodeId={startNodeId}
                  frames={frames} index={frameIndex} playing={playing} previewRun={previewRun} primComparison={primComparison}
                  labelFonts={labelFonts} />
              ))}
            </aside>
            {algorithm === 'floyd-warshall' ? (
              <FloydWarshallDetails graph={graph} frames={floydFrames} index={mstIndex} previewRun={previewRun}
                fromNodeId={startNodeId} toNodeId={goalNodeId}
                onSelectPair={(fromId, toId) => { setStartNodeId(fromId); setGoalNodeId(toId) }} onResize={setDockSize} />
            ) : algorithm === 'dijkstra' ? (
              <DijkstraDetails graph={graph} goalNodeId={goalNodeId} frames={dijkstraFrames} index={mstIndex}
                previewRun={previewRun} onResize={setDockSize} />
            ) : (
              <MstDetails graph={graph} algorithm={algorithm} frames={frames} index={frameIndex}
                previewRun={previewRun} currentEdgeId={primComparison?.edgeId} onResize={setDockSize} />
            )}
          </div>
        )}
      </div>
      <MstControls nodes={graph.nodes} session={mst} treeOpen={treeOpen} onAlgorithmChange={(next) => {
        mst.changeAlgorithm(next)
        if (algorithm === 'explore') setTreeOpen(true)
        if (next !== 'explore') chooseTool(null)
      }} onStartChange={(id) => {
        changeStart(id)
        chooseTool(null)
      }} onGoalChange={(id) => {
        changeGoal(id)
        chooseTool(null)
      }} onPairFromChange={(id) => {
        setStartNodeId(id)
        chooseTool(null)
      }} onPairToChange={(id) => {
        setGoalNodeId(id)
        chooseTool(null)
      }} toggleTree={() => setTreeOpen(!treeOpen)} />
    </main>
  )
}

export default App
