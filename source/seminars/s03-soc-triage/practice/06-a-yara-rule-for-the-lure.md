## 6. A YARA rule for the lure

Write rules the mail gateway and the file scanner can use the next time this campaign comes round. Test each on **every** file it lists. The first rule matches on the look-alike sender domain alone: see what else it catches. The second must match only the RFQ email. The third is for the shortcut itself, built from what the exporters' association says every shortcut in this campaign carries.

- [ ] Test the domain-only rule: which files does it match? Are they emails?
- [ ] Write a rule that matches only rfq-drawings.eml, with three things only that email has
- [ ] Test the shortcut rule: it should match the parsed shortcut, not the EDR list or the alert that quote the same command
- [ ] One line on what each rule would miss

```tool yara
{"rule": "rule scc_velotrade_domain\n{\n  meta:\n    description = \"Anything that mentions the look-alike buyer domain\"\n  strings:\n    $d = \"velotrade-gmbh.example\"\n  condition:\n    $d\n}\n", "n": 5, "files": ["alerts-thursday.json", "ai-verdicts.json", "intel.json", "known_bad.txt", "mail.log", "proxy.log", "reported/rfq-drawings.eml"], "blank": ["rule"]}
```

```tool yara
{"rule": "rule scc_rfq_iso_lure\n{\n  meta:\n    description = \"The fake RFQ that delivers a disk image to purchase and sales teams\"\n    author = \"SOC\"\n    reference = \"AL-5203, message 4E8A51D73\"\n  strings:\n    $subject = \"Subject: RFQ FW-\"\n    $iso = \"application/x-iso9660-image\"\n    $lure = \"double-click RFQ_FW-\"\n  condition:\n    all of them\n}\n", "n": 1, "files": ["alerts-thursday.json", "ai-verdicts.json", "intel.json", "known_bad.txt", "mail.log", "proxy.log", "reported/rfq-drawings.eml"], "blank": ["rule"]}
```

```tool yara
{"rule": "rule scc_rfq_shortcut\n{\n  meta:\n    description = \"Shortcut from the RFQ disk image: runs hidden PowerShell behind a PDF name\"\n  strings:\n    $machine = \"desktop-q7k2m1\"\n    $target = \"C:\\\\Windows\\\\System32\\\\cmd.exe\"\n    $ps = \"-w hidden -nop -enc\"\n    $icon = \"msedge.exe\"\n  condition:\n    3 of them\n}\n", "n": 1, "files": ["suspect/lnk-parsed.txt", "edr-processes.csv", "alerts-thursday.json"], "blank": ["rule"]}
```

?> How many files does the domain-only rule match? :: 5

?> How many of the three files does the shortcut rule match? :: 1
