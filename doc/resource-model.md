# Resource model

Resources have a stable ID, a name, a type, and a parent ID where applicable. Type-specific properties describe each resource. Layout is stored separately.

| Type | Parent | Key properties |
| --- | --- | --- |
| Datacenter | None | Name |
| Cluster | Datacenter | Name |
| Namespace | Cluster | Name |
| Node | Cluster | Name |
| Workload | Namespace | Kind, labels |
| Pod | Namespace or Workload | Labels |
| Container | Pod | Image, listening ports |
| Service | Namespace | Type, ports, selector |
| Gateway | Namespace | Listeners |
| External resource | Datacenter or none | Address, ports |

A workload can represent a Deployment, StatefulSet, or DaemonSet. A Pod can also exist without a workload.

A Node is independent of namespace hierarchy. A Pod may reference a Node for placement. A Pod does not belong to a Node in the resource tree.

Each listening port has a number, a transport protocol, and an optional name. Containers in a Pod share the Pod network namespace.

## Structure rules

- Allow only the parent types listed in the table.
- Prevent cycles in the resource tree.
- Keep IDs unique and references valid.
- Do not treat moving a shape as moving a Kubernetes resource in a real cluster.

Datacenter and external resource are diagram concepts, not native Kubernetes resource kinds.
