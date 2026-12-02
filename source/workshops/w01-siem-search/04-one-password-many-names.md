## 4. One password, many names

Brute force tries many passwords on one account. **Password spraying** tries a few passwords on many accounts, so no account
locks. `dc(user)` counts the **distinct** user names an address tried.

```tool siem
{"q": "action=failure src_ip=198.51.100.77 | stats dc(user) as users count", "n": 1, "files": ["auth.log"], "blank": ["q"]}
```

?> How many different user names did 198.51.100.77 try? :: 9

Nine names in 13 tries is a spray. Some names (admin, oracle, ubuntu) do not even exist here; some (sync, dealer.dewas) do.
