## 4. Rule two: encoded PowerShell, then tune it

Attackers hide PowerShell commands in Base64 with `-enc`. A rule for that:

```tool sigma
{"rule": "title: PowerShell with an encoded command\nid: 7c2e4a10-5b1f-4d8e-9a61-000000000302\nstatus: experimental\nlogsource:\n  product: windows\n  service: security\ndetection:\n  selection:\n    EventID: 4688\n    NewProcessName|endswith: '\\powershell.exe'\n    CommandLine|contains: ' -enc '\n  condition: selection\nlevel: high\n", "n": 2, "ls": true, "blank": ["rule"]}
```

Two hits, but one is on **it-01**. Decode both Base64 strings (CyberChef: From Base64, then Decode text UTF-16LE).

?> What does the it-01 command decode to? :: Get-Hotfix

?> Which program started it on it-01? (file name) :: runner.exe

That is IT's deployment tool listing installed updates: a **false positive**. Don't delete the rule; add a **filter** for the
known-good parent, and say so in `falsepositives`.

```tool sigma
{"rule": "title: PowerShell with an encoded command\nid: 7c2e4a10-5b1f-4d8e-9a61-000000000302\nstatus: experimental\nlogsource:\n  product: windows\n  service: security\ndetection:\n  selection:\n    EventID: 4688\n    NewProcessName|endswith: '\\powershell.exe'\n    CommandLine|contains: ' -enc '\n  filter_deploy:\n    ParentProcessName|endswith: '\\PDQ\\Deploy\\runner.exe'\n  condition: selection and not filter_deploy\nfalsepositives:\n  - IT deployment tool runner.exe on it-01 (filtered by its full parent path)\nlevel: high\ntags:\n  - attack.execution\n  - attack.t1059.001\n", "n": 1, "ls": true, "blank": ["rule"]}
```

> Hint: filter on the full parent path, not just the account `svc.deploy`. An attacker who steals the account would be filtered
> out too.
