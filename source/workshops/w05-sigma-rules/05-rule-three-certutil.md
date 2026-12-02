## 5. Rule three: certutil downloads a file

`certutil.exe` is a Windows tool for certificates. It can also download files, which attackers love because it is already on every
PC. IT uses it too, to check hashes. `|contains|all` needs every value in the list.

```tool sigma
{"rule": "title: Certutil downloads a file\nid: 7c2e4a10-5b1f-4d8e-9a61-000000000303\nstatus: experimental\nlogsource:\n  product: windows\n  service: security\ndetection:\n  selection:\n    EventID: 4688\n    NewProcessName|endswith: '\\certutil.exe'\n    CommandLine|contains|all:\n      - '-urlcache'\n      - 'http'\n  condition: selection\nfalsepositives:\n  - None known here; certutil -hashfile is not matched\nlevel: high\ntags:\n  - attack.command_and_control\n  - attack.t1105\n", "n": 1, "ls": true, "blank": ["rule"]}
```

?> From which address did certutil download the file? :: 198.51.100.140

?> Where did it save it? (full path) :: C:\Users\Public\r.exe

Try removing the `CommandLine` line: the rule then matches IT's `certutil -hashfile` too (2 hits). Put it back.
