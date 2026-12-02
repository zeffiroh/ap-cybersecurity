## 10. Hand in

Hand in this notebook. It carries every answer, tool result and report from the Kaveri case.

**Rubric**

| Criterion | Points |
|---|---|
| Access review: every high-risk account found and a decision made, and the risk the review missed named | 4 |
| Attack path from the QA account to Domain Admins, every hop explained | 4 |
| AS-REP roasting shown in the domain controller's log and the Kerberos trace | 4 |
| Service account to domain admin: the permission change and the group change, with times | 4 |
| Cloud: what the stolen key did, from the audit log | 3 |
| Policy diff: least privilege that stops every attacker action and breaks no normal work | 5 |
| Detections: rules for AS-REP roasting and the permission change, tested on the logs | 3 |
| Write-up: the path, the fix for each hop, in the order to do them | 3 |

- [ ] Access review decisions saved
- [ ] Attack path written hop by hop
- [ ] Policy replay at 0 and 0
- [ ] Both Sigma rules tested
- [ ] Report complete
- [ ] Press Hand in
