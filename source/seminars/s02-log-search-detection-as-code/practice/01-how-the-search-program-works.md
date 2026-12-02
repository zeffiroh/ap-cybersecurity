## 1. How the search program works

New case, same program. Periyar Spice Exports in Kochi sells whole spices to importers through a buyer portal. Three logs from Monday 16 November 2026 are loaded. Read `README.txt` first, then let the program tell you what it made of each file.

- [ ] One row per file: its format and its number of events
- [ ] Which programs wrote to auth.log? One of them is not SSH: what is it?

```tool siem
{"q": "* | stats count by source sourcetype", "n": 3, "files": ["auth.log", "access.log", "eventlogs/Security.jsonl"], "blank": ["q"]}
```

```tool siem
{"q": "sourcetype=syslog | stats count by process", "n": 5, "files": ["auth.log"], "blank": ["q"]}
```

?> How many events does the program hold across the three files? :: 310

?> Which program in auth.log writes the buyer portal's sign-ins? (process name) :: buyerauth
