# Architecture

## Overview

Kube Policy Map is a single-page editor hosted on GitHub Pages. All editing, storage, and export happen in the browser.

| Tool | Purpose |
| --- | --- |
| React and TypeScript | UI and typed domain model |
| Vite | Build |
| React Flow | Diagram rendering and interaction |
| React state and Local Storage | Editor state and local persistence |
| GitHub Actions | Build and deploy to GitHub Pages |

## Repository layout

```text
doc/            Design documents
src/
  domain/       Resource, connection, and policy models and rules
  diagram/      React Flow nodes, edges, canvas, and model mapping
  components/   Toolbar, resource panel, and property panel
  storage.ts    Local Storage and JSON files
  export.ts     Image and Mermaid exports
  App.tsx       Editor layout and state
tests/          Model and editor tests
examples/       Synthetic example diagrams
.github/workflows/  Build and deployment
```

## Data and rendering

The domain model is the source of truth. It stores resources, connections, and policies. The layout stores positions and sizes separately. The diagram layer maps both to React Flow nodes and edges. Resources are not moved or resized on the canvas: nodes follow the diagram, and React Flow only reports measured sizes, which the nodes keep so their handles stay in place. Links are routed on the diagram layout.

The editor checks basic structure and references. It does not evaluate whether traffic is allowed in a real cluster.

Use one page with a resource panel, a canvas, a property panel, and a toolbar. Support zoom, pan, and fit to view. The resource panel and the property panel can collapse to a narrow rail.

Save diagrams locally and support JSON import and export. Export PNG, SVG, and Mermaid from the domain model and layout. SVG and PNG use a standalone renderer, so exported styling may differ from the editor.
