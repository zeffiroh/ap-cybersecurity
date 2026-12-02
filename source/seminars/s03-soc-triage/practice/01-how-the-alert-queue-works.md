## 1. How the alert queue works

The same program, a new shift. Today's queue is **Sutlej Cycle Components** in Ludhiana, and the file is `alerts-thursday.json`. Read `README.txt` first: it says who is who and what each evidence file is. Open the queue and look around before you set any disposition.

- [ ] Compare the raw JSON with how the queue shows the same alert
- [ ] Which alerts come with no evidence files at all? What will you decide them on?
- [ ] Which alert is about a machine you won't find in assets.csv by name?

```tool alerts
{"file": "alerts-thursday.json", "d": {}, "n": 0, "blank": ["d"]}
```

?> How many alerts in the queue have an empty evidence list? :: 2

?> Which alert's host is an address, not a machine name? :: AL-5209
