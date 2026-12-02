## 4. Scope it with search

How did they get in, and is anyone else hit? Count the denied MFA pushes, find the one that was approved, and check whether the same address touched any other account. The spray at 17:40 is a separate attacker: show that with the data, not a guess.

- [ ] Sign-ins by user and result from 198.51.100.212
- [ ] The time of the approval, in UTC and in Dubai time
- [ ] Did the spray address get any account? Did 198.51.100.212 try any other account?
- [ ] The MFA search in KQL

```tool siem
{"q": "source=signins.csv src_ip=198.51.100.212 | stats count by user result mfa_result", "n": 3, "files": ["signins.csv"], "blank": ["q"]}
```

```tool siem
{"q": "source=signins.csv src_ip=198.51.100.66 | stats count by result", "n": 1, "files": ["signins.csv"], "blank": ["q"]}
```

```tool siem
{"q": "signins | where mfa_result == \"denied\" | summarize count() by user, src_ip, country", "lang": "kql", "n": 1, "files": ["signins.csv"], "blank": ["q"]}
```

?> How many MFA pushes did r.haddad deny before one was approved? :: 7

?> At what Dubai time (HH:MM) was the push approved? :: 23:53

?> How many accounts did 198.51.100.212 sign in to? :: 1
