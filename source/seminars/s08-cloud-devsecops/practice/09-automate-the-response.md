## 9. Automate the response

Run a playbook on Kitaab's cloud alerts. Automate the routine; leave judgement to a person.

```tool soar
{"pb": "when severity >= high\n  enrich\n  ticket\n  if intel == malicious then block\n  if rule contains \"access key\" then disable\n  notify\n\nwhen severity == low\n  enrich\n  ticket\n", "file": "cloud/alerts-cloud.json", "n": 13, "blank": ["pb"]}
```

?> Which account does the playbook disable? :: ci-builder

?> How many addresses or domains does it block? :: 2

?> Which alert ID is the public bucket that is meant to be public? :: KL-705

<details><summary>Model note</summary>

13 automatic actions on 6 alerts. KL-701 (the key from a new country): intel says 198.51.100.23 is malicious, so it's blocked, ci-builder is disabled, a ticket opened and someone paged. KL-702 (the CI job talking to collect.paste-drop.example): the domain is blocked. KL-703 (bulk download of recordings): ticket and page. KL-704, the recordings bucket, gets a ticket and a page but no automatic change. KL-705 is the thumbnails bucket, public on purpose, and KL-706 is an intern on the office Wi-Fi: both only get a ticket. Disabling ci-builder stops deploys: say so in the ticket.

</details>
