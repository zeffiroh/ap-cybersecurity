## 8. The same hunt in KQL

Many teams use KQL instead of SPL. KQL starts from a **table** (here each log is a table: `auth`, `access`), then each `|` step
filters or shapes it. `where` picks rows; `summarize` does what SPL's `stats` does.

```tool siem
{"q": "auth | where action == \"failure\" | summarize count() by src_ip | sort by count_ desc", "lang": "kql", "n": 2, "files": ["auth.log"], "blank": ["q"]}
```

```tool siem
{"q": "auth | where src_ip == \"198.51.100.77\" and action == \"failure\" | summarize dcount(user)", "lang": "kql", "n": 1, "files": ["auth.log"], "blank": ["q"]}
```

?> Which KQL word does the job of SPL's stats? :: summarize

?> What number does dcount(user) give? :: 9

Same answers, other language. Learn the moves (count, pivot, join), and the syntax follows.
