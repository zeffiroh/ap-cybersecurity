## 4. Work the queue

Give all ten alerts a disposition and a one-line reason that points at evidence. The rule from the walkthrough still holds: you write **exactly one** escalation. But one incident can raise more than one alert. If two alerts are the same attack, escalate both and say so in the reason; they go into the one escalation in step 9.

- [ ] Every alert has a disposition and a reason
- [ ] Which alerts are one incident, and how do you know? (names, times, the file that links them)
- [ ] Check every machine alert against the change calendar before you call it an attack
- [ ] Notes for the next shift

```tool alerts
{"file": "alerts-thursday.json", "d": {"AL-5201": "handled", "AL-5202": "handled", "AL-5203": "escalate", "AL-5204": "handled", "AL-5205": "benign", "AL-5206": "benign", "AL-5207": "escalate", "AL-5208": "false", "AL-5209": "handled", "AL-5210": "handled"}, "n": 2, "blank": ["d"]}
```

?> Which alert is the same incident as AL-5203? :: AL-5207

?> Did ra-agent.exe start on erp01 inside the approved change window? (yes or no) :: yes

?> Who approved that change? :: Amandeep Arora
