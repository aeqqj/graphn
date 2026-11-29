import { useId, useRef, useState, type ReactNode } from 'react'
import { usePanelResize } from './mst/use-panel-resize'

type Props = {
  label: string
  contentKey?: string
  controls?: ReactNode
  children: ReactNode
  tree?: { open: boolean; onOpenChange: (open: boolean) => void }
  onSplitChange?: (ratio: number) => void
}

export function SimulationPanel({ label, contentKey, controls, children, tree, onSplitChange }: Props) {
  const [detailsOpen, setDetailsOpen] = useState(false)
  const toggleRef = useRef<HTMLButtonElement>(null)
  const id = useId()
  const contentId = tree ? 'mst-tree-content' : id
  const open = tree?.open ?? detailsOpen
  const setOpen = tree?.onOpenChange ?? setDetailsOpen
  const { panelRef, sizeStyle, resizing, handleProps } = usePanelResize(tree ? 'tree' : 'details', onSplitChange)
  const resizeLabel = tree ? 'tree preview' : 'details'
  return (
    <div ref={panelRef} className={`simulation-panel${tree ? ' mst-inspector' : ''}`} style={sizeStyle} data-open={open} data-resizing={resizing}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !open) return
        event.stopPropagation()
        setOpen(false)
        toggleRef.current?.focus()
      }}>
      <div className="simulation-panel-controls">
        <button ref={toggleRef} type="button" className="tool-button label-button simulation-panel-toggle"
          aria-expanded={open} aria-controls={contentId} onClick={() => setOpen(!open)}>
          {tree ? 'Spanning tree' : 'Simulation details'}
          <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="m4 6 4 4 4-4" /></svg>
        </button>
        {open && controls}
      </div>
      <div key={contentKey} id={contentId} className="simulation-panel-scroll" hidden={!open} role="region" aria-label={label} tabIndex={open ? 0 : -1}>
        {open && children}
      </div>
      {open && <>
        <button type="button" className="simulation-resize-grip" aria-label={`Resize ${tree ? 'tree preview' : 'simulation details'}`}
          title="Drag to resize · Arrow keys to resize · Home to reset" {...handleProps('corner')}>
          <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
            <path d="m4 7 3-3M4 12l8-8m-3 8 3-3" />
          </svg>
        </button>
        <button type="button" className={`simulation-resize-handle simulation-resize-${tree ? 'bottom' : 'top'}`} aria-label={`Resize ${resizeLabel} height`}
          title="Drag to resize height · Arrow keys to resize · Home to reset" {...handleProps(tree ? 'bottom' : 'top')} />
        <button type="button" className="simulation-resize-handle simulation-resize-left" aria-label={`Resize ${resizeLabel} width`}
          title="Drag to resize width · Arrow keys to resize · Home to reset" {...handleProps('left')} />
      </>}
    </div>
  )
}
