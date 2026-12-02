## 1. How the night desk works

New client, same desk. **Sadeem Design Studio** is an architecture practice in Al Quoz, Dubai (UTC+4). Its evening is your night. This client lives in the cloud: there is no laptop log and no packet capture tonight. The evidence is the sign-in log, the mailbox and files audit log, the change list and the intel feed, so the SIEM does most of the work.

- [ ] Run the inventory search
- [ ] Which file holds the most events? Which one covers every user?
- [ ] Note which file answers "who signed in from where" and which answers "what did they do once inside"

```tool siem
{"q": "* | stats count by source sourcetype", "n": 3, "files": ["signins.csv", "mailaudit.jsonl", "changes.csv"], "blank": ["q"]}
```

?> Which evidence file holds the most events? :: signins.csv

?> How many events do the three files hold together? :: 76
