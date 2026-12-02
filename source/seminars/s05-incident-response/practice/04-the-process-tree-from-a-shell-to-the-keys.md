## 4. The process tree: from a shell to the data

Follow the attacker's hands on both machines, on both nights. At Garnet they stole a credential from memory. Here they found one another way: look for the command that searched a share.

```tool proctree
{"marks": ["disp-ws07|7208", "disp-ws07|7215", "disp-ws07|7230", "disp-ws07|7244", "disp-ws07|7262", "disp-ws07|7301", "disp-ws07|7340", "disp-ws07|7388", "disp-ws07|7455", "disp-ws07|8040", "disp-ws07|8102", "fs01|5210", "fs01|5222", "fs01|5301", "fs01|5303", "fs01|5310", "fs01|5318", "fs01|5402"], "n": 18, "files": ["process.csv"], "blank": ["marks"]}
```

- [ ] On Tuesday: what did the attacker run from cmd.exe, in order?
- [ ] Which program sent the data out, and from which shares?
- [ ] On Wednesday: what started the programs on fs01, and what ran before the locker?
- [ ] Mark every attacker process, on both nights

?> Which program copied the shares out? (file name) :: bkagent.exe

?> Which program searched the IT share for the word password? (file name) :: findstr.exe

?> Which service started the programs on fs01? :: VFLSync
