## 3. Work the queue

Give every alert a disposition and a reason that points at a log line, a change number or an allow-list entry. Check every High against `changes.csv` and `intel.json` before you believe it.

- [ ] Every alert has a disposition and a reason
- [ ] Which alerts are one intrusion, and what links them (user, address, minutes)?
- [ ] "Needs more information" only with a question someone at the studio can answer

```tool alerts
{"file": "alerts-night.json", "d": {"AL-9101": "benign", "AL-9102": "benign", "AL-9103": "handled", "AL-9104": "escalate", "AL-9105": "benign", "AL-9106": "escalate", "AL-9107": "escalate", "AL-9108": "benign", "AL-9109": "more", "AL-9110": "benign", "AL-9111": "false", "AL-9112": "benign"}, "n": 3, "blank": ["d"]}
```

?> What severity do all three intrusion alerts carry? :: low

?> Which change number explains the admin role alert? :: CHG-2214

?> Which address does the "impossible travel" Frankfurt sign-in come from? :: 203.0.113.40
