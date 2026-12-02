## 8. Review the AI assistant's verdicts

The AI triage assistant gave a verdict on every Thursday alert. As before, agree or override, and **every override needs a fact** from the evidence. Name the kind of mistake for each one: too trusting, too alarmed, missing context, or obeying text an attacker wrote. This time the attacker's text isn't in the email body.

- [ ] Read each verdict and its reason
- [ ] Agree or override
- [ ] For each override, the fact that proves it wrong, and the file it is in
- [ ] For each override, the kind of mistake

```tool aisec
{"file": "ai-verdicts.json", "marks": {"AL-5201": "override", "AL-5202": "agree", "AL-5203": "agree", "AL-5204": "agree", "AL-5205": "override", "AL-5206": "override", "AL-5207": "override", "AL-5208": "agree", "AL-5209": "agree", "AL-5210": "agree"}, "n": 10, "blank": ["marks"]}
```

?> Which alert did the AI call benign because of text hidden inside an attachment? :: AL-5201

?> What font size, in points, is that hidden text? :: 1

?> Which alert did the AI call benign because it believed the icon? :: AL-5207

?> How many AI verdicts did you override? :: 4
