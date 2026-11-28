import { Modal } from '../../shared/ui/Modal'
import type { useGraphEditor } from './use-graph-editor'

type Props = ReturnType<typeof useGraphEditor>['dialog']

export function GraphEditorDialog({
  nodes, tool, editorOpen, selectedEdge, selectedNode, selection, nodeLabel,
  nodeName, nextNode, source, target, weight, error, chooseTool, connectNodes, saveWeight,
  removeSelection, setEditorOpen, setNodeName, setSource, setTarget, setWeight, setError,
}: Props) {
  return (
    <>
      <Modal open={editorOpen} title={tool === 'add' ? 'Add node' : tool === 'connect' ? 'Connect nodes' :
        selectedEdge ? `${nodeLabel(selectedEdge.source)} ↔ ${nodeLabel(selectedEdge.target)}` : `Node ${nodeLabel(selectedNode ?? '')}`}
        className="creation-modal" onDismiss={() => chooseTool(null)}>
          {tool === 'add' && <form onSubmit={(event) => { event.preventDefault(); setEditorOpen(false) }}>
            <div className="node-creation-fields">
              <span className="node-preview" aria-hidden="true">{nodeName.trim() || nextNode.label}</span>
              <label className="creation-field">Node label
                <input type="text" value={nodeName} maxLength={40} placeholder={nextNode.label}
                  onChange={(event) => setNodeName(event.target.value)} />
              </label>
            </div>
            <p className="creation-hint">Name your node, then choose where it goes on the canvas.</p>
            <div className="modal-actions">
              <button type="button" className="tool-button label-button" onClick={() => chooseTool(null)}>Cancel</button>
              <button type="submit" className="tool-button label-button primary-button">Place on canvas</button>
            </div>
          </form>}
          {tool === 'connect' && <form className="connection-form" noValidate onSubmit={(event) => {
            event.preventDefault()
            connectNodes(source ?? '', target)
          }}>
            <div className="connection-endpoints">
              <label className="creation-field"><span className="endpoint-label"><span className="step-dot" data-complete={!!source}>1</span> From</span>
                <select aria-label="From node" value={source ?? ''} onChange={(event) => { setSource(event.target.value || null); setError('') }}>
                  <option value="">Select…</option>
                  {nodes.map((node) => <option key={node.id} value={node.id}>{node.label}</option>)}
                </select>
              </label>
              <span className="connection-arrow" aria-hidden="true">→</span>
              <label className="creation-field"><span className="endpoint-label"><span className="step-dot" data-complete={!!target}>2</span> To</span>
                <select aria-label="To node" value={target} onChange={(event) => { setTarget(event.target.value); setError('') }}>
                  <option value="">Select…</option>
                  {nodes.map((node) => <option key={node.id} value={node.id} disabled={node.id === source}>{node.label}</option>)}
                </select>
              </label>
            </div>
            <p className="creation-hint">Choose two endpoints and a weight, or pick the nodes directly on the canvas.</p>
            <div className="creation-actions">
              <label className="creation-field connection-weight">Weight
                <input aria-label="Edge weight" type="number" step="any" value={weight}
                  onChange={(event) => { setWeight(event.target.value); setError('') }} />
              </label>
              <button className="tool-button label-button primary-button" type="submit" disabled={!source || !target}>Create connection</button>
              <button className="tool-button label-button canvas-pick-button" type="button" onClick={() => setEditorOpen(false)}>Pick on canvas instead</button>
            </div>
          </form>}
          {selectedEdge && <form className="creation-actions" noValidate onSubmit={(event) => { event.preventDefault(); saveWeight() }}>
            <label className="creation-field connection-weight">Weight
              <input aria-label="Edge weight" type="number" step="any" value={weight} onChange={(event) => { setWeight(event.target.value); setError('') }} />
            </label>
            <button className="tool-button label-button primary-button" type="submit">Save weight</button>
          </form>}
          {selectedNode && <>
            <p className="creation-hint">Drag this node on the canvas to move it, or connect it to another node.</p>
            <button type="button" className="tool-button label-button primary-button" onClick={() => chooseTool('connect')}>Connect this node</button>
          </>}
          {selection && <button className="tool-button label-button delete-button" type="button" onClick={removeSelection}>Delete {selection.kind}</button>}
          {error && <p className="editor-error" role="alert">{error}</p>}
      </Modal>
      {tool && !editorOpen && <div className="editor-row placement-prompt">
        <span role="status">{tool === 'add' ? `Click empty canvas to place ${nodeName.trim() || nextNode.label}.` :
          source ? `Now click a second node to connect to ${nodeLabel(source)}.` : 'Click the first node to connect.'}</span>
        <button className="tool-button label-button" type="button" onClick={() => setEditorOpen(true)}>Edit details</button>
        <button className="tool-button label-button" type="button" onClick={() => chooseTool(null)}>Cancel</button>
        {error && <span className="editor-error" role="alert">{error}</span>}
      </div>}
    </>
  )
}
