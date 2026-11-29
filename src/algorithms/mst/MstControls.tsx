import type { GraphNode } from '../../graph/model/graph'
import type { AlgorithmChoice, useMstSession } from './use-mst-session'

type Props = {
  nodes: GraphNode[]
  session: ReturnType<typeof useMstSession>
  treeOpen: boolean
  onAlgorithmChange: (algorithm: AlgorithmChoice) => void
  onStartChange: (id: string | null) => void
  toggleTree: () => void
}

export function MstControls({ nodes, session, treeOpen, onAlgorithmChange, onStartChange, toggleTree }: Props) {
  const { algorithm, startNodeId, mstIndex, lastIndex, forwardLabel, playing, moveMst, togglePlaying, restartMst } = session
  return (
    <div className="algorithm-strip" role="group" aria-label="Algorithm controls">
      <div className="algorithm-setup">
        <div className="algorithm-field">
          <label htmlFor="algorithm-select">Algorithm</label>
          <select id="algorithm-select" className="preset-select" value={algorithm} onChange={(event) => onAlgorithmChange(event.target.value as AlgorithmChoice)}>
            <option value="explore">Explore</option>
            <option value="kruskal">Kruskal</option>
            <option value="prim">Prim</option>
          </select>
        </div>
        {algorithm === 'prim' && nodes.length > 0 && (
          <div className="algorithm-field mst-start">
            <label htmlFor="prim-start">Start node</label>
            <select id="prim-start" className="preset-select" value={startNodeId ?? ''} onChange={(event) => onStartChange(event.target.value || null)}>
              <option value="">Choose a node</option>
              {nodes.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
            </select>
          </div>
        )}
      </div>
      {algorithm !== 'explore' && (<>
        <div className="mst-playback" role="group" aria-label="MST playback">
          <button className="tool-button label-button" type="button" disabled={mstIndex === 0} onClick={() => moveMst(mstIndex - 1)}>Back</button>
          <button className={`tool-button label-button${algorithm === 'prim' ? ' mst-prim-forward' : ''}`} type="button"
            disabled={mstIndex >= lastIndex} onClick={() => moveMst(mstIndex + 1)}>{forwardLabel}</button>
          <button className="tool-button label-button mst-play" type="button" data-playing={playing}
            disabled={mstIndex >= lastIndex} onClick={togglePlaying}>{playing ? 'Pause' : 'Play'}</button>
          <button className="tool-button label-button" type="button" disabled={!playing && mstIndex === 0} onClick={restartMst}>Restart</button>
        </div>
        <button className="tool-button label-button mst-toggle" type="button" aria-expanded={treeOpen}
          aria-controls="mst-inspector" onClick={toggleTree}>
          {treeOpen ? 'Hide tree' : 'Show tree'}
        </button>
      </>)}
    </div>
  )
}
