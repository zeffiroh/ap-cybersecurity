## 2. Review access like an auditor

Run the Access review and make a decision for every flagged account. Then look at what the review did not flag: none of the accounts on this case's attack path is an administrator.

```tool identity
{"decisions": {"m.fernandes": "reduce", "v.anand": "disable", "s.balaji": "delete", "d.karthik": "mfa", "j.mary": "mfa", "p.nair": "mfa"}, "n": 2, "blank": ["decisions"]}
```

- [ ] A decision for every high-risk account
- [ ] Which risky account does the review miss, and why can't a list of groups show it?

?> Which account does the review mark as critical? :: m.fernandes

?> How many days has v.anand gone without logging on? :: 146
