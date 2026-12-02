## 8. Decide under pressure

Responders make calls before they have all the facts. Play the tabletop as the incident lead. Each choice costs time; the debrief at the end says what good looks like.

```tool tabletop
{"file": "tabletop-garnet-ransomware.json", "path": [{"node": "t1", "c": 0, "label": "Pull the network cable, cut the VPN session, keep the machines powered on"}, {"node": "t2", "c": 0, "label": "Don't pay; restore from the Thursday tape; get legal advice on the customer contracts"}, {"node": "t3", "c": 0, "label": "File with CERT-In by 06:31 UTC with what we know, and update later"}, {"node": "t4", "c": 0, "label": "Turn on MFA for every VPN account and reset s.kale and adm.rjoshi before bringing fs02 back"}, {"node": "t5", "c": 0, "label": "Tell staff and the affected customer plainly what happened and what you are doing"}], "n": 10, "blank": ["path"]}
```

- [ ] Play it once as the incident lead
- [ ] Play it again as the managing director: which call is hardest from that seat?
- [ ] For each decision, one line on why

Now make the first call for real. In the EDR console, cut both machines off the network without switching them off, stop the attacker's programs, and lock their files away so nothing starts them again. fs02 is the file server everyone in Garnet uses: the console will warn you, so write in the ticket that the service owner agreed. Every action lands in the Response log; that log goes into your technical annex.

```tool edr
{"isolate": ["eng-ws14", "fs02"], "kill": ["eng-ws14|6344", "eng-ws14|6790", "fs02|4410", "fs02|4601"], "quarantine": ["eng-ws14|C:\\Users\\Public\\r\\nt.exe", "eng-ws14|C:\\Users\\Public\\r\\px.exe", "fs02|C:\\Windows\\WinUpdSvc.exe", "fs02|C:\\ProgramData\\gpe\\locker.exe"], "verdicts": {"eng-ws14|6511": "tp", "eng-ws14|6630": "tp", "eng-ws14|6711": "tp", "eng-ws14|6790": "tp", "fs02|4512": "tp", "fs02|4514": "tp", "fs02|4530": "tp", "fs02|4601": "tp"}, "n": 18, "blank": ["isolate", "kill", "quarantine", "verdicts"]}
```

- [ ] Give every detection a verdict
- [ ] Isolate eng-ws14 and fs02, and note who agreed to fs02
- [ ] Kill the attacker's cmd.exe and remote-run tool on eng-ws14, and the fake service and the locker on fs02
- [ ] Quarantine the files that would start it all again
- [ ] Add to the ticket: delete WinUpdCheck.cmd from s.kale's Startup folder (step 5b) before eng-ws14 goes back on the network
- [ ] Copy the Response log into your notes for the technical annex

> Hint: Isolate, don't power off: memory is evidence. And the six-hour CERT-In clock starts when you noticed, not when you finish investigating.

> Hint: Killing a process stops it once. If its file is still on disk and a service or task points at it, it comes back. That is why WinUpdSvc.exe is quarantined as well as killed.

?> What is the best score you can get in the tabletop? :: 10

?> Which file on fs02 would start the attack again at the next boot if you only killed the processes? :: C:\Windows\WinUpdSvc.exe
