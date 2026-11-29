# Source layout

`main.tsx` mounts the workspace and startup intro. Feature code imports the modules it needs directly.

- `app/` composes the workspace. `App` owns the active graph, canvas view and shortcuts, and the MST dock layout. `GraphToolbar` renders the workspace controls.
- `graph/model/` defines the weighted graph, its fixtures, and pure edit and generation functions. `graph/rendering/` adapts that model to the 2D and 3D canvases. `graph/editor/` owns edit tools, selection, placement, and the editor and randomizer dialogs.
- `algorithms/mst/` builds Prim and Kruskal timelines, drives playback, and renders the algorithm controls, details, and resizable tree preview. The session supplies edge highlights to the graph canvases.
- `settings/` owns preferences, persistence, and the settings panel. `branding/` owns the startup intro. Static brand assets and their generator live in `public/` and `scripts/`.
- `shared/ui/` contains the reusable native dialog wrapper.

`index.css` holds global styles and workspace layout and imports the editor styles. `styles/dropdowns.css` applies shared select styling. Settings and intro styles live beside their components.
