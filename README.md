# graphn

A focused browser canvas for exploring weighted graphs before an algorithm begins. The demo is a small connected, undirected, simple graph with a seeded force layout, node dragging, pan/zoom, weight labels, selection, and a repeatable reset. The graph model is kept separate from layout state so future Kruskal and Prim visualizations can highlight nodes and edges without owning the physics.

## Run locally

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```

## Canvas controls

- Drag a node to reposition it; drag empty space to pan; scroll or trackpad to zoom at the pointer.
- Use the unobtrusive top toolbar to pause/resume the simulation, reset the seeded layout, fit the graph, or toggle weights.
- Keyboard shortcuts: `Space` pause/resume, `R` reset, `F` fit, `W` toggle weights, `Escape` clear selection.

The project is intentionally frontend-only and has no backend or runtime data dependencies.
