## 5. What did it do as root?

sudo writes every command it runs into the log. `awk -F 'COMMAND='` splits each line at `COMMAND=`: the command is on the right,
and the time is the third word on the left.

```tool logsearch
{"file": "auth.log", "q": "COMMAND=", "n": 4, "blank": ["q"]}
```

?> Which program downloaded a file from 198.51.100.200? :: wget

?> Where did it save the file? (full path) :: /var/tmp/.k

A file whose name starts with a dot is hidden from a plain `ls`. `chmod +x` made it a program. That is what the hosting company
is seeing.
