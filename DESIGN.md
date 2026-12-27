# Kube Policy Map — Design

## 1. Goal

Kube Policy Map is a lightweight, browser-based diagram editor for designing and reviewing cross-namespace network access in Kubernetes.

It represents intended network access, not actual traffic or the effective enforcement state of a cluster. The diagram is a visual allowlist: connections that are not drawn are assumed to be denied under the design's default-deny model.

## 2. Scope

- Create and edit namespaces, logical Pods, and listening ports.
- Draw directional ingress and egress rules between Pods.
- Group Pods by namespace.
- Hide or show intra-namespace connections.
- Export the diagram as an image or Mermaid source.
- Save and reload diagrams locally.

### Non-goals

- Connecting to a Kubernetes cluster or reading live resources.
- Collecting traffic, metrics, or logs.
- Validating, generating, or applying Kubernetes NetworkPolicy or CiliumNetworkPolicy manifests.
- Simulating policy enforcement or determining actual connectivity.
- Authentication, collaboration, server-side storage, or a backend.

## 3. Diagram model

| Element | Description |
| --- | --- |
| Namespace | A named visual group containing logical Pods. |
| Pod | A logical representation of a workload. Deployments, StatefulSets, DaemonSets, and individual Pods use the same visual type. Replicas are not modeled separately. |
| Port | A listening port on a Pod, identified by a port number and transport protocol. |
| Edge | A directional allow rule from a source Pod to a destination Pod and port. Each edge is explicitly classified as ingress or egress. |

### Direction and policy semantics

For communication initiated by Pod A toward Pod B on TCP port 8080:

- An **egress** edge represents Pod A's permission to connect to Pod B on TCP/8080.
- An **ingress** edge represents Pod B's permission to accept the connection from Pod A on TCP/8080.
- Both edges point from A to B. They differ in which side owns the rule, not in the packet direction.
- The editor must allow defining either rule independently or both together.
- Reverse connections are separate rules. Response packets do not require a reverse edge merely to represent a reply.

Only explicit allow rules are drawn. Denied connections are not rendered, and the application does not infer or validate permissions. Default deny is a diagram convention, not a claim that the deployed Kubernetes cluster is configured that way.

### Example

```mermaid
flowchart LR
  subgraph NS_A["Namespace: A"]
    A["Pod: A<br/>TCP 443"]
  end
  subgraph NS_B["Namespace: B"]
    B["Pod: B<br/>TCP 8080"]
    C["Pod: C<br/>TCP 9090"]
  end
  A -->|"Egress TCP/8080"| B
  A -->|"Ingress TCP/8080"| B
  B -->|"Egress TCP/9090"| C
  B -->|"Ingress TCP/9090"| C
  linkStyle 0,2 stroke:#2563eb
  linkStyle 1,3 stroke:#16a34a
```

## 4. User interface

The main screen consists of a diagram canvas, an element editor, and a compact toolbar.

### Canvas

- Render each namespace as a labeled group.
- Render logical Pods inside their namespace, with listening ports listed on the Pod.
- Display an arrow toward the destination Pod or port.
- Distinguish ingress and egress with both color and text.
- Use parallel edges when both rule types connect the same endpoints.
- Support moving elements, panning, zooming, and fitting the diagram to the viewport.

### Editing

- Add, rename, and remove namespaces and Pods.
- Add, edit, and remove listening ports.
- Create a rule by selecting source Pod, destination Pod, destination port, and rule type (ingress, egress, or both).
- Edit or remove individual rules.
- Confirm deletions that would also remove connected elements.

### Display filters

- Show ingress rules.
- Show egress rules.
- Show intra-namespace connections (off by default).

Filters affect presentation only. Hidden connections remain in the diagram data.

## 5. Data format

The editor uses a versioned JSON document with stable element IDs. Names and IDs are separate so renaming an element does not break its connections.

```json
{
  "version": 1,
  "name": "Example",
  "namespaces": [
    { "id": "ns-a", "name": "A" },
    { "id": "ns-b", "name": "B" }
  ],
  "pods": [
    {
      "id": "pod-a",
      "namespaceId": "ns-a",
      "name": "A",
      "ports": [{ "id": "port-a", "number": 443, "protocol": "TCP" }]
    },
    {
      "id": "pod-b",
      "namespaceId": "ns-b",
      "name": "B",
      "ports": [{ "id": "port-b", "number": 8080, "protocol": "TCP" }]
    }
  ],
  "rules": [
    {
      "id": "rule-egress",
      "sourcePodId": "pod-a",
      "destinationPodId": "pod-b",
      "destinationPortId": "port-b",
      "direction": "egress"
    },
    {
      "id": "rule-ingress",
      "sourcePodId": "pod-a",
      "destinationPodId": "pod-b",
      "destinationPortId": "port-b",
      "direction": "ingress"
    }
  ]
}
```

Layout positions and display preferences may be stored separately from the topology so visual changes do not modify rule semantics.

Validate the document structure, references, supported protocols (TCP, UDP, SCTP), and port numbers (1–65535). This is input validation only, not Kubernetes policy validation.

## 6. Import, export, and persistence

| Format | Purpose |
| --- | --- |
| JSON | Full-fidelity editable diagram backup and import. |
| SVG | Scalable vector image for documentation. |
| PNG | Raster image for documents and presentations. |
| Mermaid | Editable flowchart source for Markdown, GitHub, and supported documentation tools. |

- SVG and PNG exports capture the complete visible diagram, not just the current viewport.
- Mermaid export preserves namespace groups, Pod labels, port labels, arrow direction, and rule types. Mermaid controls its own layout, so positions may differ from the canvas.
- Image and Mermaid exports respect the current display filters. JSON always contains the full diagram.
- Provide copy-to-clipboard for Mermaid and file downloads for all export formats.
- Save work automatically to browser local storage. JSON export/import is the portable backup mechanism; browser storage is not a durable backup.

## 7. Architecture and hosting

Start with a static client-side web application using HTML, CSS, JavaScript, and SVG for the graph. No backend is required. Prefer native browser APIs and introduce dependencies only when there is a demonstrated need.

Separate the data model, diagram rendering, editing interactions, and export logic. Keep the repository simple and deploy static assets through GitHub Pages.

All diagram data stays in the browser. Do not send topology data to analytics, external rendering services, or a remote API. The public GitHub repository contains application code and synthetic examples only, not private infrastructure information.

## 8. MVP acceptance criteria

- Create two namespaces and add Pods with listening ports.
- Draw a directional ingress rule, an egress rule, or both for the same destination.
- Hide intra-namespace connections independently from ingress and egress.
- Rename a Pod without breaking its rules.
- Save locally, reload, and restore a complete diagram from exported JSON.
- Export readable SVG, PNG, and Mermaid representations.
- Open the application from GitHub Pages without credentials or Kubernetes access.

## 9. Future considerations

Consider these only after the core editor is useful: multiple diagrams, improved automatic layout, undo/redo, and bulk editing. Importing existing policy manifests or performing policy validation would be a separate project decision, not part of the MVP.
