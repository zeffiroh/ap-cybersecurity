## 1. The setting

**Workshop: Sigma rules that find it next time.** One program, about 90 minutes.

> Godavari Freight, Rajahmundry. Tuesday 24 November 2026. All times are UTC (India is UTC+5:30).

On Tuesday morning a bookings PC, **ws-07**, opened a spreadsheet with macros. The SOC found the attack by hand. Your job is to
write **Sigma** rules, written once in YAML, that any SIEM can run, so next time nobody has to look. And to make sure the IT
team's own nightly work does not set them off.

The evidence is in `~/case`: process creation events (4688) from three machines. README.txt says which accounts are IT's.

- [ ] Read README.txt
- [ ] Open **Sigma rules** from the program bar
