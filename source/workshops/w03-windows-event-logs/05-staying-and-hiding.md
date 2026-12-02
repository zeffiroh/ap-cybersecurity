## 5. Staying in, and hiding (4698, 1102)

Attackers want to come back after a reboot, and want nobody to read what they did.

```tool events
{"file": "eventlogs/Security.jsonl", "ids": "4698, 1102", "n": 2, "blank": ["ids", "src", "q"]}
```

?> What is the scheduled task called? :: OneDrive Sync Helper

?> Which program does it run? (full path) :: C:\ProgramData\odsync.exe

?> Which event ID shows the audit log being cleared? :: 1102

The task borrows a familiar name and runs as SYSTEM at every logon. The cleared log did not hide anything here, because every
event had already gone to the log server (README.txt). That is why logs are forwarded.
