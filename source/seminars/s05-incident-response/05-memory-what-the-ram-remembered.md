## 5. Memory: what the RAM remembered

The incident team took a memory image of eng-ws14 at 01:14 and ran Volatility on it. Open the image in Memory forensics and run the plugins yourself; the saved Volatility output stays in captured\ as a fallback. Memory shows things logs can miss: exited processes, the command lines, network connections and who was in which session.

```tool memory
{"file": "memory/eng-ws14.json", "pids": [6790, 6511, 6630], "n": 3, "blank": ["pids"]}
```

- [ ] windows.info, then windows.pstree: what did cmd.exe 6344 start?
- [ ] windows.netscan: which process holds the SMB connection to fs02, and which one talked to an outside address?
- [ ] Tick Compare pslist and psscan: which process only psscan finds, and why?
- [ ] windows.dumpfiles --pid 6790: confirm px.exe on disk by its hash
- [ ] Add px.exe, the hidden PowerShell and rundll32 to Findings, then save

- [ ] Which PID is lsass, and which process dumped it?
- [ ] What did nt.exe do with the dump?
- [ ] Which account and password hash did px.exe use, against which server?
- [ ] Which session were they in, and whose was the other one?

> Hint: In px.exe's command line, -H is an NTLM hash. Using a hash instead of a password is "pass the hash". The netscan line shows the connection it made.

?> What is lsass's PID on eng-ws14? :: 724

?> Which account did px.exe use on fs02? :: adm.rjoshi

?> In which RDP session number was the attacker? :: 3

> Hint: windows.malfind shows one RWX region, in solidcad.exe, with no MZ header. That's the CAD program's own script engine, not injection. Check the path and the DLLs before you call it bad.

?> Which PID holds the SMB connection to 10.50.1.12:445? :: 6790

?> Which process is in psscan but not in pslist? :: powershell.exe

?> Which outside address did it connect to? :: 203.0.113.140
