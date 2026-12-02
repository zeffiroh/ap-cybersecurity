## 8. Decide under pressure

Play the tabletop as the incident lead. This time the question about paying comes after you know the data has already gone.

```tool tabletop
{"file": "tabletop-frostline-double-extortion.json", "path": [{"node": "t1", "c": 0, "label": "Cut the p.bhoyar session, block 198.51.100.61, isolate fs01 and disp-ws07 but keep them powered on"}, {"node": "t2", "c": 0, "label": "Don't pay; restore from the immutable cloud copy; get legal advice before any contact with the attacker"}, {"node": "t3", "c": 0, "label": "Report to CERT-In by 05:10 UTC with what we know, and update later"}, {"node": "t4", "c": 0, "label": "Patch the appliance to 9.2.3, end every VPN session, reset p.bhoyar and svc-filecopy, take the password out of map-drives.ps1, then restore"}, {"node": "t5", "c": 0, "label": "Tell customers and staff plainly what happened, that their contacts' details were taken, and what to watch for"}], "n": 10, "blank": ["path"]}
```

- [ ] Play it once as the incident lead, once as the managing director
- [ ] For each decision, one line on why

Now respond in the EDR console. Give every detection a verdict. Isolate both machines without switching them off. Stop the attacker's programs that are still running, and quarantine the files that a service or a Run key would start again. fs01 is the server the control room needs: write in the ticket who agreed.

```tool edr
{"isolate": ["disp-ws07", "fs01"], "kill": ["disp-ws07|8040", "disp-ws07|8102", "fs01|5210", "fs01|5402"], "quarantine": ["disp-ws07|C:\\ProgramData\\vbk\\bkagent.exe", "disp-ws07|C:\\ProgramData\\vbk\\rx.exe", "fs01|C:\\Windows\\VFLSync.exe", "fs01|C:\\ProgramData\\vfl\\lk.exe"], "verdicts": {"disp-ws07|7301": "tp", "disp-ws07|7388": "tp", "disp-ws07|7455": "tp", "disp-ws07|8102": "tp", "fs01|5301": "tp", "fs01|5303": "tp", "fs01|5310": "tp", "fs01|5318": "tp", "fs01|5402": "tp"}, "n": 19, "blank": ["isolate", "kill", "quarantine", "verdicts"]}
```

- [ ] A verdict on every detection
- [ ] Isolate, kill and quarantine, and save the response
- [ ] Add to the ticket: delete the VBK Agent Run value (step 5b) and take the password out of map-drives.ps1

?> What is the best score you can get in the tabletop? :: 10

?> The team noticed the incident at 23:10 UTC on Wednesday. By what UTC time must CERT-In be told? (HH:MM) :: 05:10

?> Which file on disp-ws07 would the Run value start again at the next boot? (full path) :: C:\ProgramData\vbk\bkagent.exe
