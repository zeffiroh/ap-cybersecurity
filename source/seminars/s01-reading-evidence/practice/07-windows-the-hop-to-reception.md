## 7. Windows: the hop to the billing PC

conn.log showed mcs01 opening Remote Desktop (port 3389) to bill-pc02. Now read it from the PC's side. Two facts you need: **Logon Type 10** is a Remote Desktop logon, and in the RemoteConnectionManager log **1149** is a Remote Desktop sign-in that passed (261 is only "a connection arrived"). With process auditing on, **4688** shows each program started and its command line.

```tool events
{"file": "eventlogs/Security.jsonl", "ids": "4625", "q": "10.40.1.15", "n": 2, "blank": ["ids", "src", "q"]}
```

```tool events
{"file": "eventlogs/Security.jsonl", "ids": "4624, 4688, 4779", "q": "payclerk", "n": 8, "blank": ["ids", "src", "q"]}
```

```tool events
{"file": "eventlogs/RemoteConnectionManager.jsonl", "ids": "261, 1149", "q": "", "n": 6, "blank": ["ids", "src", "q"]}
```

- [ ] Which account failed first, which one got in, and with which Logon Types?
- [ ] The source address is mcs01, but what client name does the logon report? What does that tell you about whose computer was really at the other end?
- [ ] Which commands ran in that session, in order? Where did the archive go?
- [ ] Compare with itadmin's logon in the morning: what is the same, and what is not?

> Hint: \\tsclient\ is how a Remote Desktop session reaches the drives of the computer the user is sitting at.

?> Which account did the Remote Desktop logon use? :: payclerk

?> Which client name does the logon report? :: WIN-K3VQ8RD20

?> What was the archive called? (file name only) :: p.zip

?> Which folder went into the archive? (full path) :: D:\Payments\2026-11
