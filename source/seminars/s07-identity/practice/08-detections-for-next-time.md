## 8. Detections for next time

Write two Sigma rules: one for the roast, one for the permission change on Domain Admins. Test them on the logs and check they don't fire on normal traffic.

```tool sigma
{"rule": "title: AS-REP roasting - a TGT handed out without pre-authentication\nid: 7b2c4f10-3a51-4e7d-9a2e-0c1d00000711\nstatus: experimental\ndescription: 4768 with pre-authentication type 0. Every account should prove its password first; type 0 means the reply can be cracked offline.\nlogsource:\n  product: windows\n  service: security\ndetection:\n  selection:\n    EventID: 4768\n    PreAuthType: '0'\n  condition: selection\nfalsepositives:\n  - Very old devices that can't do pre-authentication; list them by account\nlevel: high\ntags:\n  - attack.credential_access\n  - attack.t1558.004\n", "n": 1, "ls": true, "blank": ["rule"]}
```

```tool sigma
{"rule": "title: Permissions changed on a privileged group\nid: 7b2c4f10-3a51-4e7d-9a2e-0c1d00000712\nstatus: experimental\ndescription: 5136 changing nTSecurityDescriptor on Domain Admins. Who may edit this group should almost never change.\nlogsource:\n  product: windows\n  service: security\ndetection:\n  selection:\n    EventID: 5136\n    AttributeLDAPDisplayName: nTSecurityDescriptor\n    ObjectDN|contains: 'CN=Domain Admins'\n  condition: selection\nfalsepositives:\n  - A planned change by the directory team, with a change ticket\nlevel: critical\ntags:\n  - attack.privilege_escalation\n  - attack.t1222.001\n", "n": 1, "ls": true, "blank": ["rule"]}
```

- [ ] The roast rule matches the one type 0 request and none of the normal ones
- [ ] The permission rule matches the change on Domain Admins and not the changes on svc-ivr
- [ ] One line on how each rule could be missed by an attacker

?> How many events does the AS-REP rule match? :: 1
