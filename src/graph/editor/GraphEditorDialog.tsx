import { Modal } from '../../shared/ui/Modal'
import { CONNECTION_HOLD_MS } from './connection-hold'
import type { useGraphEditor } from './use-graph-editor'

type Props = ReturnType<typeof useGraphEditor>['dialog']

export function GraphEditorDialog({
  tool, editorOpen, selectedEdge, selectedNode, selection, nodeLabel,
  nodeName, nextNode, connection, weight, error, chooseTool, connectNodes, saveNodeName, saveWeight,
  removeSelection, setEditorOpen, setNodeName, setWeight, setError,
}: Props) {
  return (
    <>
      <Modal open={editorOpen} title={tool === 'add' ? 'Add node' : connection ? 'Set connection weight' :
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
          {connection && <form noValidate onSubmit={(event) => {
            event.preventDefault()
            connectNodes()
          }}>
            <p className="creation-hint">{nodeLabel(connection.source)} ↔ {nodeLabel(connection.target)}</p>
            <label className="creation-field connection-weight">Weight
              <input aria-label="Edge weight" type="number" step="any" value={weight}
                onChange={(event) => { setWeight(event.target.value); setError('') }} />
            </label>
            <div className="modal-actions">
              <button className="tool-button label-button" type="button" onClick={() => chooseTool(null)}>Cancel</button>
              <button className="tool-button label-button primary-button" type="submit">Create connection</button>
            </div>
          </form>}
          {selectedEdge && <form className="creation-actions" noValidate onSubmit={(event) => { event.preventDefault(); saveWeight() }}>
            <label className="creation-field connection-weight">Weight
              <input aria-label="Edge weight" type="number" step="any" value={weight} onChange={(event) => { setWeight(event.target.value); setError('') }} />
            </label>
            <button className="tool-button label-button primary-button" type="submit">Save weight</button>
          </form>}
          {selectedNode && <>
            <form className="creation-actions" noValidate onSubmit={(event) => { event.preventDefault(); saveNodeName() }}>
              <label className="creation-field">Node label
                <input aria-label="Node label" type="text" value={nodeName} maxLength={40}
                  onChange={(event) => { setNodeName(event.target.value); setError('') }} />
              </label>
              <button className="tool-button label-button primary-button" type="submit">Save name</button>
            </form>
            <p className="creation-hint">Drag to move this node. Hold it still for {CONNECTION_HOLD_MS === 1000 ? '1 second' : `${CONNECTION_HOLD_MS / 1000} seconds`} to start a connection.</p>
          </>}
          {selection && <button className="tool-button label-button delete-button" type="button" onClick={removeSelection}>Delete {selection.kind}</button>}
          {error && <p className="editor-error" role="alert">{error}</p>}
      </Modal>
      {tool && !editorOpen && <div className="editor-row placement-prompt">
        <span role="status">Click empty canvas to place {nodeName.trim() || nextNode.label}.</span>
        <button className="tool-button label-button" type="button" onClick={() => setEditorOpen(true)}>Edit details</button>
        <button className="tool-button label-button" type="button" onClick={() => chooseTool(null)}>Cancel</button>
        {error && <span className="editor-error" role="alert">{error}</span>}
      </div>}
    </>
  )
}
