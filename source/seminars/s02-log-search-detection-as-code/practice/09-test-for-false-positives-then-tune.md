## 9. Test for false positives, then tune

Three more rules, one per attacker step. One of them is noisy on this PC because real software also lives in `C:\ProgramData`. Tune it without losing the attack.

- [ ] Run the ProgramData rule as it is: who else does it accuse?
- [ ] Tune it with a filter that names the real program and its parent, then run it again
- [ ] Run the log-clearing and Run-key rules
- [ ] A tuning note under each rule

```tool sigma
{"rule": "title: Program started from ProgramData\nstatus: experimental\nlogsource:\n  product: windows\n  service: security\ndetection:\n  selection:\n    EventID: 4688\n    NewProcessName|contains: '\\ProgramData\\'\n  condition: selection\nlevel: medium\n", "n": 3, "ls": true, "blank": ["rule"]}
```

```tool sigma
{"rule": "title: Program started from ProgramData (tuned)\nid: 7b2e4c10-1a9f-4c61-8b3e-5d2f00000002\nstatus: experimental\nlogsource:\n  product: windows\n  service: security\ndetection:\n  selection:\n    EventID: 4688\n    NewProcessName|contains: '\\ProgramData\\'\n  filter_vendor:\n    NewProcessName|startswith: 'C:\\ProgramData\\KeralaDocs\\ExportDesk\\'\n    ParentProcessName|endswith: '\\svchost.exe'\n  condition: selection and not filter_vendor\nfalsepositives:\n  - Other vendor updaters installed to ProgramData (add each, with its parent)\nlevel: high\ntags:\n  - attack.defense_evasion\n  - attack.t1036.005\n", "n": 1, "ls": true, "blank": ["rule"]}
```

```tool sigma
{"rule": "title: Event log cleared with wevtutil\nid: 7b2e4c10-1a9f-4c61-8b3e-5d2f00000003\nstatus: experimental\nlogsource:\n  product: windows\n  service: security\ndetection:\n  selection:\n    EventID: 4688\n    NewProcessName|endswith: '\\wevtutil.exe'\n    CommandLine|contains: ' cl '\n  condition: selection\nfalsepositives:\n  - An admin clearing a test machine's logs (needs a change ticket)\nlevel: high\ntags:\n  - attack.defense_evasion\n  - attack.t1070.001\n", "n": 2, "ls": true, "blank": ["rule"]}
```

```tool sigma
{"rule": "title: Run key added with reg.exe\nid: 7b2e4c10-1a9f-4c61-8b3e-5d2f00000004\nstatus: experimental\nlogsource:\n  product: windows\n  service: security\ndetection:\n  selection:\n    EventID: 4688\n    NewProcessName|endswith: '\\reg.exe'\n    CommandLine|contains|all:\n      - ' add '\n      - '\\CurrentVersion\\Run'\n  condition: selection\nfalsepositives:\n  - Installers that add a start-up entry (they rarely use reg.exe)\nlevel: high\ntags:\n  - attack.persistence\n  - attack.t1547.001\n", "n": 1, "ls": true, "blank": ["rule"]}
```

?> Which real program does the untuned ProgramData rule accuse? (file name) :: edsupd.exe

?> What name did the attacker give the Run value? :: IntelGfxTray

?> Which log did wevtutil clear first? :: Windows PowerShell
