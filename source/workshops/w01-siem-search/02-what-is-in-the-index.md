## 2. What is in the index?

A SIEM reads every log into one index. Each line becomes an **event** with **fields** (`src_ip`, `user`, `status`...). Before you
hunt, find out what you have. `*` means every event; `stats count by sourcetype` counts them by kind of log.

```tool siem
{"q": "* | stats count by sourcetype", "n": 2, "files": ["access.log", "auth.log"], "blank": ["q"]}
```

`syslog` is gw01's auth.log (SSH and sudo). `access_combined` is the portal's web log.

?> How many events came from gw01's auth log (sourcetype syslog)? :: 26
