# Kube Policy Map

A browser-based diagram editor for Kubernetes infrastructure, network connections, and policies.

## Run locally

```sh
npm ci
npm run dev
```

Open the URL printed by Vite.

## Use the editor

- Add resources from the toolbar or explorer. Choose a valid parent.
- Drag or resize resources. Select them to edit properties.
- Add a connection from the toolbar or drag between connection handles.
- Define ingress and egress rules separately from traffic connections.
- Filter links to focus on the part of the diagram you need.
- Export JSON backups, SVG or PNG images, and Mermaid diagrams.

Diagrams stay in the browser. This tool does not validate Kubernetes policies or check network reachability.

## Development

```sh
npm test
npm run build
```

GitHub Actions builds and deploys the static site to GitHub Pages.

## Design

- [Architecture](doc/architecture.md)
- [Resource model](doc/resource-model.md)
- [Connection model](doc/connection-model.md)
- [Policy model](doc/policy-model.md)
- [Roadmap](doc/roadmap.md)
