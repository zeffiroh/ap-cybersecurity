## 4. What it ran (4688) and what it changed (4720, 4732)

Event **4688** records every new process with its command line. Filter on the account.

```tool events
{"file": "eventlogs/Security.jsonl", "ids": "4688", "q": "itadmin", "n": 4, "blank": ["ids", "src", "q"]}
```

`net user NAME PASSWORD /add` makes an account; `net localgroup Administrators NAME /add` makes it an admin. Windows also writes
its own events for both:

```tool events
{"file": "eventlogs/Security.jsonl", "ids": "4720, 4732", "n": 2, "blank": ["ids", "src", "q"]}
```

?> What is the new account called? :: helpdesk$

?> Which group was it added to? :: Administrators

A name ending in `$` looks like a computer account to a tired eye. That is the point.
