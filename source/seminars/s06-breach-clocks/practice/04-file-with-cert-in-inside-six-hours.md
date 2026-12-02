## 4. File with CERT-In inside six hours

File now, with what you know at about 17:30 UTC. Then advance the clock, answer the inbox, and send an update when the facts change. The form is empty this time: fill every field from your notes.

```tool certin
{"file": "certin-sagarmala.json", "form": {"name": "Farhan Merchant", "role": "Chief Information Security Officer", "email": "ciso@sagarmala.example", "phone": "+91 22 4000 7700", "org": "Sagarmala Insurance Brokers Pvt Ltd", "sector": "Insurance (broker registered with IRDAI)", "occurred": "2027-11-20 14:22", "detected": "2027-11-20 16:00", "type": "Data breach", "systems": "PolicyDesk portal API policydesk.sagarmala.example (/v3/documents/{id}/download), Linux servers in Mumbai; the document store holding proposers' health declarations.", "symptoms": "One client logged in as policyholder P-58213 asked for document numbers 400001 to 401620 in order from 14:22 to 15:49 UTC. The portal sent 1,486 documents (1,306 health declarations, 180 PAN copies) of 1,325 policyholders. The document check was removed in release 7.1 on 9 November. Reported by a policyholder by email at 16:00 UTC. Still checking whether the files were shared.", "indicators": "203.0.113.77; User-Agent Go-http-client/1.1; sequential GET /v3/documents/{id}/download with the session of P-58213.", "actions": "Blocked 203.0.113.77; revoked the session and locked P-58213; rolling back release 7.1; logs preserved; DPO informed.", "personal": "yes", "filed": "2027-11-20 17:30"}, "n": 0, "blank": ["form"]}
```

- [ ] Detection time matches the evidence (the moment it was brought to your notice)
- [ ] Type, personal data, systems, indicators, actions
- [ ] Filed before 22:00 UTC
- [ ] Inbox answered; an update sent after the CISO's message; a careful answer to Kestrel Row

?> Which address goes in the indicators? :: 203.0.113.77

?> What do you put in "When you noticed it" (UTC, YYYY-MM-DD HH:MM)? :: 2027-11-20 16:00
