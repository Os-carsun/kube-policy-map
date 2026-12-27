# Resource model

Resources have a stable ID, a name, a type, and a parent ID where applicable. Every resource can have labels. Use unique key=value pairs separated by commas or newlines. Labels are not inherited from parents. Type-specific properties describe each resource. Layout is stored separately.

| Type | Parent | Key properties |
| --- | --- | --- |
| Datacenter | None | Name |
| Cluster | Datacenter | Name |
| Namespace | Cluster | Name |
| Workload | Namespace | Kind |
| Pod | Namespace or Workload | Listening ports |
| Container | Pod | Image, listening ports |
| Service | Namespace | Type, ports, selector |
| Gateway | Namespace | Listeners |
| External resource | Datacenter or none | Address, ports |

A workload can represent a Deployment, StatefulSet, or DaemonSet. A Pod can also exist without a workload.

Existing diagrams with Node resources and Pod placement references remain readable, but new diagrams do not expose them.

Each listening port has a number, a transport protocol, and an optional name. Containers in a Pod share the Pod network namespace.

## Structure rules

- Allow only the parent types listed in the table.
- Prevent cycles in the resource tree.
- Keep IDs unique and references valid.
- Do not treat moving a shape as moving a Kubernetes resource in a real cluster.

Datacenter and external resource are diagram concepts, not native Kubernetes resource kinds.
