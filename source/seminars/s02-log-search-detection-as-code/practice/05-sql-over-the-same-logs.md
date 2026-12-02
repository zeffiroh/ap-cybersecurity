## 5. SQL over the same logs

Real buyers use up-to-date browsers. A stuffing tool usually sends one fixed user agent. Group the sign-in posts by user agent and status.

- [ ] Sign-in posts by user agent and status
- [ ] Which user agent never appears outside the attack?

```tool sql
{"q": "SELECT useragent, status, COUNT(*) AS hits FROM access WHERE uri_path = '/buyer/login' AND method = 'POST' GROUP BY useragent, status ORDER BY hits DESC", "n": 10, "files": ["access.log"], "blank": ["q"]}
```

?> How many sign-in posts used the Chrome/114 user agent? :: 48

?> How many requests in total did 203.0.113.58 make? :: 10
