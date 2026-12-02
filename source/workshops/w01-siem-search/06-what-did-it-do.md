## 6. What did the account do?

sudo logs every command run as root. Compare the normal runs with the one in the middle of the night.

```tool siem
{"q": "process=sudo user=sync | table _time command", "n": 4, "files": ["auth.log"], "blank": ["q"]}
```

?> Which program sent the packed file out of gw01? (program name) :: curl

> Hint: `tar czf /tmp/.d.tgz /srv/dealers` packs the dealers folder into one file. The next command uploads it (`-T`).
