# graphn

Explore and edit weighted graphs. The canvas starts in 2D with the small sample graph. Use the graph selector to switch presets and the **3D** button to toggle the WebGL view. Edits stay with each preset until you reload the page.

## Presets

- **Small sample:** an eight-node weighted graph bundled with the app.
- **Zachary’s Karate Club:** 34 members and 78 ties from [Zachary’s 1977 study](https://doi.org/10.1086/jar.33.4.3629752), via [NetworkX](https://networkx.org/documentation/stable/reference/generated/networkx.generators.social.karate_club_graph.html). Each weight counts the contexts in which the two members interacted.
- **Les Misérables:** 77 characters and 254 weighted co-occurrences from Donald Knuth’s *The Stanford GraphBase*, via [NetworkX](https://networkx.org/documentation/stable/reference/generated/networkx.generators.social.les_miserables_graph.html).

## Canvas controls

- Drag nodes to move them. Drag empty space to pan in 2D or orbit in 3D. In 3D, right-drag to pan. Scroll to zoom in either view.
- Click a node or edge to select it and an edge to edit its weight. Use **Add node** and click empty space to place it. Use **Connect**, enter a weight, and click two nodes.
- Press `Space` to pause or resume the layout, `R` to reset the layout without discarding edits, `F` to fit the graph, and `Escape` to clear selection.
- Node names are visible in both views. Press `W` to show or hide weights at the center of each edge.

2D uses [force-graph](https://github.com/vasturiano/force-graph). The app loads [3d-force-graph](https://github.com/vasturiano/3d-force-graph) when you choose 3D and returns to 2D if WebGL is unavailable.

## Run locally

```bash
npm install
npm run dev
```

Build with `npm run build`. Run tests with `node --test test/*.test.ts`.
