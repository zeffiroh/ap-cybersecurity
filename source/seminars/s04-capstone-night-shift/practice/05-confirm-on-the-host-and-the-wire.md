## 5. Confirm in the audit log

The sign-in log says someone got in. The audit log says what they did with it. Every action from the attacker's address, and every action by the app they added, goes into your escalation.

- [ ] Everything from 198.51.100.212 in mailaudit.jsonl
- [ ] The inbox rule: where does it forward, which words, where does it hide the mail?
- [ ] The consent: which app, which permissions, which publisher?
- [ ] What did the app do afterwards, and from which address?

```tool siem
{"q": "source=mailaudit.jsonl ClientIP=198.51.100.212 | table _time Operation RuleName ForwardTo MoveToFolder AppName Permissions", "n": 2, "files": ["mailaudit.jsonl"], "blank": ["q"]}
```

```tool siem
{"q": "source=mailaudit.jsonl AppName=\"DocuView Pro\" | stats count sum(Items) as items by Operation ClientIP", "n": 3, "files": ["mailaudit.jsonl"], "blank": ["q"]}
```

?> To which address does the new inbox rule forward mail? :: rh.archive@mailbox-keep.example

?> Into which folder does the rule move the mail it forwards? :: RSS Subscriptions

?> How many mail items did DocuView Pro read? :: 350

?> How many files did DocuView Pro download? :: 6

?> How many seconds after the approval was the forwarding rule made? :: 289
