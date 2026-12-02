## 4. The same hunt in KQL

Write the stuffing hunt in KQL. `dcount()` counts distinct values. The answer must match SPL.

- [ ] How many different addresses sent failures for accounts that don't exist?
- [ ] Did any address in 203.0.113.0/24 sign in successfully, and with what second factor?

```tool siem
{"q": "auth | where process == \"buyerauth\" and action == \"failure\" | summarize dcount(src_ip) by reason", "lang": "kql", "n": 2, "files": ["auth.log"], "blank": ["q"]}
```

```tool siem
{"q": "auth | where process == \"buyerauth\" and action == \"success\" and src_ip startswith \"203.0.113.\" | project _time, user, src_ip, mfa", "lang": "kql", "n": 1, "files": ["auth.log"], "blank": ["q"]}
```

?> How many different addresses sent unknown_user failures? :: 12

?> Did the takeover sign-in pass a second factor? (the mfa value) :: none
