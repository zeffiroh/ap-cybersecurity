## 8. From hunt to rule: a Sigma rule on the PC

The same morning Anjali Menon on the export documents PC (`exdoc-pc01`) opened a "bill of lading draft" from Outlook. Write a rule for the first step of that chain. This time Outlook did not start cmd.exe.

- [ ] Find the program Outlook started
- [ ] Write the rule, test it, convert it with pySigma

```tool siem
{"q": "EventID=4688 | table _time ParentProcessName NewProcessName", "n": 17, "files": ["eventlogs/Security.jsonl"], "blank": ["q"]}
```

```tool sigma
{"rule": "title: Office program starts a script host\nid: 7b2e4c10-1a9f-4c61-8b3e-5d2f00000001\nstatus: experimental\ndescription: Outlook, Word or Excel starting mshta, wscript, cmd or PowerShell is how most attachment malware begins.\nlogsource:\n  product: windows\n  service: security\ndetection:\n  selection:\n    EventID: 4688\n    ParentProcessName|endswith:\n      - '\\WINWORD.EXE'\n      - '\\EXCEL.EXE'\n      - '\\OUTLOOK.EXE'\n    NewProcessName|endswith:\n      - '\\mshta.exe'\n      - '\\wscript.exe'\n      - '\\cmd.exe'\n      - '\\powershell.exe'\n  condition: selection\nfalsepositives:\n  - Office add-ins that call a script on purpose (rare; list them)\nlevel: high\ntags:\n  - attack.defense_evasion\n  - attack.t1218.005\n", "n": 1, "ls": true, "blank": ["rule"]}
```

?> Which program did Outlook start? (file name) :: mshta.exe

?> From which host did PowerShell download its file? :: bl-view.cochinfreight-docs.example
