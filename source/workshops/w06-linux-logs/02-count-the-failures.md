## 2. Count the failures

`grep` prints lines that contain a word; `grep -c` only counts them. Then cut each line down to the address with `grep -o`
(print only the matching part), and count with `sort | uniq -c | sort -rn` (sort, count repeats, biggest first).

- [ ] Count every failed password
- [ ] Count them by address

```tool logsearch
{"file": "auth.log", "q": "Failed password", "n": 18, "blank": ["q"]}
```

?> How many failed passwords are in auth.log? :: 18

?> How many failed passwords came from 198.51.100.200? :: 9

?> How many came from 203.0.113.14? :: 9

> Hint: two addresses, the same count. The count alone does not tell you which one matters; the next step does.
