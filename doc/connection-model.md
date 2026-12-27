# Connection model

A connection describes a user-defined traffic path. It has a source, a target, and optional transport protocol and destination port. An application protocol can add more detail.

| Connection type | Properties |
| --- | --- |
| TCP | Destination port |
| UDP | Destination port |
| SCTP | Destination port |
| HTTP or HTTPS | Port, method, path, host |
| gRPC | Port, service, method |
| Localhost | Port, protocol |
| Generic | Label |
| Routing | Label |

Transport protocols and application protocols are separate fields. For example, a connection can use TCP with HTTP metadata. Generic connections do not require a protocol.

## Connection rules

- Connections are directed from source to target.
- Allow connections within and across namespaces, clusters, and datacenters.
- Allow localhost connections between containers in the same Pod.
- Allow Service-to-Pod and Gateway-to-Service links. These represent logical routing relationships, not separate transport sessions.
- Allow connections to resources or listening ports. Reject references to missing endpoints.
- Use distinct visual styles for connection types.

A connection represents intended traffic. It does not assert that traffic is reachable or allowed by a policy.
