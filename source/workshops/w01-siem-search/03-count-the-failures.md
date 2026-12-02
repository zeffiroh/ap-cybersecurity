## 3. Count first

SPL reads left to right: a search, a pipe `|`, then a command on the results. `action=failure` picks failed SSH logins,
`stats count by src_ip` groups them by address, and `sort - count` puts the biggest first.

```tool siem
{"q": "sourcetype=syslog action=failure | stats count by src_ip | sort - count", "n": 2, "files": ["auth.log"], "blank": ["q"]}
```

Two addresses failed. One is the background noise every internet server gets (a few tries at root). The other is the night's
story.

?> Which address failed most often? :: 198.51.100.77

?> How many times did it fail? :: 13

> Hint: if you get more rows, check you wrote `action=failure`, not `failure` on its own.
