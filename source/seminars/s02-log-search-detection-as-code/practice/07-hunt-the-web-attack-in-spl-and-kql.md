## 7. Hunt the takeover in SPL and KQL

Follow 203.0.113.58 through the web log after its sign-in worked. Then read the portal's audit lines again: the attacker changed two things, and one of them stops the buyer hearing about the other.

- [ ] Every request from 203.0.113.58, in order
- [ ] The posts only, in KQL
- [ ] Which change would hide the fraud from the buyer? Look closely at the new address's domain

```tool siem
{"q": "sourcetype=access_combined clientip=203.0.113.58 | table _time method uri status bytes", "n": 10, "files": ["access.log"], "blank": ["q"]}
```

```tool siem
{"q": "access | where clientip == \"203.0.113.58\" and method == \"POST\" | project _time, uri, status", "lang": "kql", "n": 6, "files": ["access.log"], "blank": ["q"]}
```

?> Which page changed the buyer's notification email? (the path) :: /buyer/account/contacts

?> What is the look-alike domain of the new notification email? :: hanse-gewurz.example

?> How many seconds after the takeover sign-in was the ship-to changed? :: 137
