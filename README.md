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
- Select a resource to edit its properties and to show only its links. Resources keep the positions and sizes from the diagram file; the canvas does not move or resize them.
- Select a link or its label to highlight the resources it connects. Hover a label for the full rule.
- Add a connection from the toolbar.
- Collapse the Explorer and Properties panels to give the canvas more room.
- Define ingress and egress rules separately from traffic connections.
- Use the Show options in the toolbar to focus on the links you need.
- Export JSON, SVG or PNG images, and Mermaid diagrams. The Export menu chooses which links to include: traffic connections, ingress rules, egress rules, or any mix.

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
