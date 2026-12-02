## 8. Leave a new detection behind

The forwarding alert was Low and generic. Write rules that would have stood out: an inbox rule that forwards outside the company, and an app consent that asks to send mail. Test both on the audit log; each should match the attack and nothing else (n.qureshi's own rule must stay quiet).

- [ ] A forwarding-rule rule with a filter for the studio's own domain
- [ ] A consent rule
- [ ] One tuning note each, and the severity you would give them

```tool sigma
{"rule": "title: Inbox rule forwards mail outside the company\nid: 7b2e4c10-1a9f-4c61-8b3e-5d2f00000406\nstatus: experimental\nlogsource:\n  product: m365\n  service: exchange\ndetection:\n  selection:\n    Operation: 'New-InboxRule'\n    ForwardTo|contains: '@'\n  filter_own:\n    ForwardTo|endswith: '@sadeemstudio.example'\n  condition: selection and not filter_own\nfalsepositives:\n  - A partner forwarding to their own outside address on purpose (record it as an exception)\nlevel: high\ntags:\n  - attack.collection\n  - attack.t1114.003\n", "n": 1, "ls": true, "blank": ["rule"]}
```

```tool sigma
{"rule": "title: App consent that can read and send mail\nid: 7b2e4c10-1a9f-4c61-8b3e-5d2f00000407\nstatus: experimental\nlogsource:\n  product: m365\n  service: audit\ndetection:\n  selection:\n    Operation: 'Consent to application'\n    Permissions|contains|all:\n      - 'Mail.Read'\n      - 'Mail.Send'\n  condition: selection\nfalsepositives:\n  - Approved mail add-ins (list them by AppId)\nlevel: high\ntags:\n  - attack.credential_access\n  - attack.t1528\n", "n": 1, "ls": true, "blank": ["rule"]}
```

?> How many events does the forwarding rule match? :: 1

?> What is the AppId of the app to remove? :: 5f0c7a21-9d4e-4b8a-a1c3-77e0d2b4c911
