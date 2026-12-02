## 3. Rule one: Office starts PowerShell

`|endswith` matches the end of a value. A list under one field means "any of these". Two fields in one selection must both match.

```tool sigma
{"rule": "title: Office program starts PowerShell\nid: 7c2e4a10-5b1f-4d8e-9a61-000000000301\nstatus: experimental\ndescription: Excel, Word or Outlook starting PowerShell is how most macro malware begins.\nlogsource:\n  product: windows\n  service: security\ndetection:\n  selection:\n    EventID: 4688\n    ParentProcessName|endswith:\n      - '\\EXCEL.EXE'\n      - '\\WINWORD.EXE'\n      - '\\OUTLOOK.EXE'\n    NewProcessName|endswith: '\\powershell.exe'\n  condition: selection\nfalsepositives:\n  - Office add-ins that run a script on purpose (rare; list them)\nlevel: high\ntags:\n  - attack.execution\n  - attack.t1204.002\n", "n": 1, "ls": true, "blank": ["rule"]}
```

?> How many events does this rule match? :: 1

Meera's Word document on ws-12 does not match: Word started nothing.
