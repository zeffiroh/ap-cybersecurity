## 9. The AI risk register

Add the AI risks to the firm's register: likelihood, impact, treatment, control, owner, date.

```tool risk
{"rows": [{"asset": "Meera assistant", "threat": "Hidden text in an uploaded CV steers the assistant", "weakness": "CVs from job portals go straight into the knowledge base", "likelihood": 5, "impact": 4, "treatment": "mitigate", "control": "Strip hidden text; clean retrieved documents", "owner": "Head of Operations", "due": "2026-12-31"}, {"asset": "Meera tools", "threat": "Applicants' personal data emailed outside", "weakness": "send_email runs without approval to any address", "likelihood": 4, "impact": 5, "treatment": "mitigate", "control": "Approval gate; allow-list of company and client domains", "owner": "Head of Operations", "due": "2026-12-15"}, {"asset": "Meera assistant", "threat": "Shortlist code leaked", "weakness": "Secret in the system prompt", "likelihood": 4, "impact": 4, "treatment": "mitigate", "control": "Remove the code from the prompt; strict output filter", "owner": "IT lead", "due": "2026-12-15"}, {"asset": "Recruiters' use of AI", "threat": "CVs pasted into public AI tools", "weakness": "No approved tool list", "likelihood": 3, "impact": 4, "treatment": "mitigate", "control": "AI policy; block unapproved tools", "owner": "Data protection lead", "due": "2027-01-31"}, {"asset": "Meera rankings", "threat": "Unfair or wrong ranking of applicants", "weakness": "No human check on rankings", "likelihood": 3, "impact": 3, "treatment": "mitigate", "control": "A recruiter decides every shortlist", "owner": "Head of Operations", "due": "2027-01-31"}], "n": 3, "blank": []}
```

?> How many of these risks are high (score 15 or more)? :: 3
