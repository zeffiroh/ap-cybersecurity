## 2. The shape of a rule

A Sigma rule has a **title**, a **logsource** (which logs it reads), and a **detection**: named selections of field values, and a
**condition** that combines them. This first rule matches every new process: too broad to use, but it shows what is there.

```tool sigma
{"rule": "title: Any new process\nstatus: experimental\nlogsource:\n  product: windows\n  service: security\ndetection:\n  selection:\n    EventID: 4688\n  condition: selection\nlevel: low\n", "n": 10, "ls": true, "blank": ["rule"]}
```

Read the ten hits. Find the moment Excel started something it should not.

?> Which program did EXCEL.EXE start on ws-07? (file name) :: powershell.exe
