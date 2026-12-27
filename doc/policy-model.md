# Policy model

Policy rules describe intended controls on traffic. They are separate from connections.

A rule has an ID, a policy kind, a rule type, a subject, and an ingress or egress direction. An allow rule identifies a peer and may include protocol and port criteria. New rules use label selectors for the subject and peer.

## Label selectors

- Select a resource type, optional ancestor scope, and one or more key=value labels. All labels must match.
- Scope limits matches to descendants of the selected resource; without scope, match across the diagram.
- Draw links for all matching subject and peer pairs, excluding self-links. Default deny marks matching subjects.
- Update matches when labels or resources change. A rule with no matches remains valid. Deleting an explicit scope removes its rules.
- Existing ID-based rules remain editable and can be converted to label selectors.

Selectors describe diagram intent, not Kubernetes policy semantics. Set-based expressions and automatic namespace or cluster restrictions are not implemented.

| Type | Purpose |
| --- | --- |
| Ingress allow | Allow traffic from a peer to the subject |
| Egress allow | Allow traffic from the subject to a peer |
| Default deny ingress | Show ingress isolation for the subject |
| Default deny egress | Show egress isolation for the subject |
| L7 HTTP allow | Describe HTTP method, path, or host criteria |

Ingress and egress are independent. A rule on one side does not imply permission on the other side.

Use Kubernetes NetworkPolicy for L4 rules (TCP, UDP, and SCTP where supported). HTTP criteria belong to an L7 policy type, such as CiliumNetworkPolicy. The editor records the policy kind but does not enforce its semantics.

## Diagram behavior

- Show allow rules as directed links, with separate Ingress and Egress styles.
- Mark default deny on the selected resource or group. Do not draw a deny link between every pair of resources.
- Let users filter ingress and egress links independently and hide links within the same namespace.
- Do not infer allow rules, effective policies, or network reachability.

## References

- [Kubernetes Network Policies](https://kubernetes.io/docs/concepts/services-networking/network-policies/)
- [Cilium L7 Policies](https://docs.cilium.io/en/stable/security/policy/layer7/)
