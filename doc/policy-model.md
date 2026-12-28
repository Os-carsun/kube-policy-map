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

Kubernetes NetworkPolicy describes L3/L4 controls. CiliumNetworkPolicy extends these with L7 controls. The editor supports HTTP method, path, and host criteria for CiliumNetworkPolicy. It records both kinds but does not validate their full semantics.

## Diagram behavior

- Place an Ingress block and an Egress block outside the boundary of every matching allow-rule subject. All rules in a direction share that block. By default, the Ingress block is on the left and the Egress block is on the right. A block moves to the other side when most of its peers are there.
- Allow links end at the receiving subject’s Ingress block or start at the sending subject’s Egress block. The opposite end is a peer. Traffic links use normal resource handles.
- When an egress allow and an ingress allow describe the same traffic with the same criteria, draw one combined link from the Egress block to the Ingress block. The two rules may select the traffic at different levels, for example a namespace on one side and a Pod inside it on the other; the label then names the narrower source and target. Draw it only when both directions are visible. Unmatched rules keep their own links.
- Label links with protocol and port only, for example `tcp:8080` (`tcp:any` without a port, `any` without either). The full criteria, NP (NetworkPolicy) or CNP (CiliumNetworkPolicy) and L7 details, show as a tooltip and in SVG exports.
- Show separate DENY IN and DENY OUT badges on the matching resource or group. Do not draw a deny link between every pair of resources.
- Let users filter ingress and egress blocks and links independently and hide links within the same namespace.
- Route all links together at right angles. Links do not cross resources or gates, including their own endpoints, and they cross the groups around an endpoint only where the title row is empty, never over the title text or deny badges. Each link attaches to the side of a resource that gives the shortest path. Later links avoid running along or crossing earlier ones where they can. Gates on group resources sit under the title.
- Place each label where it covers the least: on or beside its link, away from resources, gates, and other labels.
- When a resource is selected, show only links that start or end at it or at one of its descendants. Selecting a non-group resource (a Pod, for example) also shows the links of its ancestor groups — the rules that apply to its whole namespace — dashed and faded, since they were not drawn for it specifically.
- When a link or its label is selected, highlight the resources at both ends, including the narrower ends of a combined link, and fade the other links. When an end is a group, also mark every endpoint-kind resource inside it (its Pods, Workloads, Services, and so on) with a dashed outline, since the rule covers all of them, not just the group box; a chip in the toolbar counts how many. A combined link's narrower ends (its `via`) are used for this, so a rule that already names a Pod on both sides covers nothing beyond it.
- Do not infer allow rules, effective policies, or network reachability.

## References

- [Kubernetes Network Policies](https://kubernetes.io/docs/concepts/services-networking/network-policies/)
- [Cilium L7 Policies](https://docs.cilium.io/en/stable/security/policy/layer7/)
