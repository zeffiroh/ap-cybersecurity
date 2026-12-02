## 3. The logon that worked (4624)

After a run of failures, look for a success from the same address.

```tool events
{"file": "eventlogs/Security.jsonl", "ids": "4624", "q": "203.0.113.88", "n": 1, "blank": ["ids", "src", "q"]}
```

?> Which account logged in from 203.0.113.88? :: itadmin

?> At what time (UTC, hh:mm:ss)? :: 09:13:02

The vendor's admin account had a weak password, and Remote Desktop let anyone on the internet try it.
