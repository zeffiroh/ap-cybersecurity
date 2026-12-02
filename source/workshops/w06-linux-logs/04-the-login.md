## 4. The login that worked

`Accepted` lines are successful logins. Compare each one with README.txt: who, from where, and how (publickey or password)?

```tool logsearch
{"file": "auth.log", "q": "Accepted", "n": 3, "blank": ["q"]}
```

?> Which account logged in from 198.51.100.200? :: deploy

?> At what time (UTC, hh:mm:ss)? :: 01:09:40

?> How did it log in: password or publickey? :: password

deploy is the build server's account. It normally logs in from 10.80.0.30 with a key (02:00:01). A password login from the
internet means the account still accepted passwords, and one of them was guessable.
