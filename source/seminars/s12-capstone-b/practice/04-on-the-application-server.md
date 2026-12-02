## 4. On the application server

Read wms-app01's Security log. Find who logged on, what they ran and what they tried to tidy up.

```tool events
{"file": "eventlogs/wms-app01-Security.jsonl", "q": "d.ghosh", "n": 7, "blank": ["ids", "src", "q"]}
```

- [ ] Who logged on, how, from where?
- [ ] What did they run, in order? Which run is normal, which isn't?
- [ ] What did they try to hide, and did they clear the log?

?> Which program exported the orders? (file name) :: wmsreport.exe

?> What was the archive called? (file name) :: kol.7z

?> Which event ID shows each program starting? :: 4688

<details><summary>Model note</summary>

d.ghosh, logon type 10 (remote desktop) from 10.70.9.41 at 00:49:31. At 00:58:14 he ran wmsreport.exe to export all Kolkata-zone orders from 1 June to 7 December with name, phone, address and items, to D:\temp\o.csv. The 00:20 run by svc-wms is the normal nightly pick list. At 01:20 7z.exe made a password-protected kol.7z; at 01:29 Edge opened upload.sendbig.example; at 01:38 he deleted both files; logoff 01:43:58. No log was cleared. This is an insider using his own access, the night before he leaves.

</details>
