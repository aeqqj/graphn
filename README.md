# graphn

A browser workspace for weighted, undirected graphs. Draw a graph, move nodes around, edit edge weights, and run graph algorithms on it with step-by-step playback.

The app opens with a random eight-node graph. Everything runs in the browser; there is no backend.

## What it does

- Add, connect, and delete nodes. Click an edge to change its weight.
- Generate a random connected graph with a fixed node count or a range, a chosen connection density, a weight range, and uniform or middle-weighted values.
- Run BFS, DFS, Dijkstra, Floyd–Warshall, Kruskal, or Prim. The canvas highlights the current step and a panel shows the algorithm's state.
- Step through a run by hand or play it back. Playback speed is in the settings.
- Switch between the force-directed 2D canvas and a 3D WebGL view. If WebGL is unavailable, the app stays in 2D.
- Change the interface and graph fonts, node label and edge weight sizes, UI scale, and playback speed. Settings are saved in local storage.

## Algorithms

| Algorithm | Notes |
| --- | --- |
| BFS / DFS | Ignore edge weights. The panel shows visit order and the queue or stack. |
| Dijkstra | Finds shortest paths from a chosen start node. It refuses graphs with negative weights. |
| Floyd–Warshall | Computes all-pairs distances and allows negative weights. Pairs affected by a negative cycle are marked −∞. |
| Kruskal | Considers edges in weight order and skips cycles. Disconnected graphs produce a spanning forest. |
| Prim | Grows a tree from a chosen start node by comparing the edges that cross the tree boundary. It starts a new component when the graph is disconnected. |

Kruskal and Prim also get a tree preview plus State, Edge comparison, and Matrix views.

## Controls

- Drag a node to move it. Drag empty space to pan in 2D or orbit in 3D; right-drag pans in 3D.
- Scroll to zoom. The toolbar has pause, reset, zoom, fit, and weights buttons.
- Click a node or edge to select it. Selecting an edge opens a weight field; selecting a node lets you connect or delete it.
- `Space` pauses or resumes the layout, `R` resets it, `F` fits the graph, `W` shows or hides edge weights, and `Escape` clears the selection.

## Run locally

```bash
npm install
npm run dev
```

`npm run build` type-checks and builds to `dist/`. `npm test` runs the Node test suite, and `npm run preview` serves the production build.

## Stack

React, TypeScript, and Vite. The canvases use [force-graph](https://github.com/vasturiano/force-graph) for 2D and [3d-force-graph](https://github.com/vasturiano/3d-force-graph) for 3D.

See [src/README.md](src/README.md) for the source layout.
