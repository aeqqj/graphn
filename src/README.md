# Source layout

`main.tsx` mounts the workspace and startup intro. Feature code imports the modules it needs directly.

- `app/` composes the workspace. `App` owns the graph, active algorithm, and canvas shortcuts. `GraphToolbar` renders the workspace controls.
- `graph/model/` defines the weighted graph, its fixtures, and pure edit and generation functions. `graph/rendering/` adapts that model to the 2D and 3D canvases. `graph/layout/` computes plane drawings and crossing-reduced positions. `graph/editor/` owns edit tools, selection, placement, and dialogs.
- `algorithms/` contains the traversal and shortest-path timelines, their results panel, and the controls and playback shared by all modes. `algorithms/mst/` contains Prim and Kruskal and the resizable tree preview. Each session supplies highlights to the graph canvases.
- `settings/` owns preferences, persistence, and the settings panel. `branding/` owns the startup intro. Static brand assets and their generator live in `public/` and `scripts/`.
- `shared/ui/` contains the shared dialog, dropdown, and range input components.

`index.css` holds global styles and workspace layout and imports the editor styles. Shared dropdown and range input styles live in `styles/`. Settings and intro styles live beside their components.
