## 6. The file server: how they arrived

On fs01 the attacker never needed a stolen hash: they used a service account's real password. Read fs01's own logs for everything that came from disp-ws07, then compare with Hayabusa and Velociraptor.

```tool events
{"file": "eventlogs/fs01-Security.jsonl", "ids": "4624, 5140, 5145", "q": "10.60.2.27", "n": 6, "blank": ["ids", "src", "q"]}
```

```tool events
{"file": "eventlogs/fs01-System.jsonl", "ids": "7045", "n": 1, "blank": ["ids", "src", "q"]}
```

- [ ] Which file on the IT$ share did p.bhoyar's session open, and when?
- [ ] Which shares did svc-filecopy open from disp-ws07 on Tuesday, and on Wednesday?
- [ ] How does svc-filecopy normally log on, and from where?
- [ ] What did Hayabusa flag as critical?

?> Which file on the IT$ share did the attacker open? (file name) :: map-drives.ps1

?> Which authentication package did svc-filecopy's Wednesday logon from disp-ws07 use? :: NTLM

?> Which command deleted the backup catalog? :: wbadmin delete catalog -quiet
