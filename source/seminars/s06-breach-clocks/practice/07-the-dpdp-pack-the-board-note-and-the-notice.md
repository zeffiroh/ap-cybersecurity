## 7. The DPDP pack: the Board note and the notice

Two readers again. The **Board** must approve the order the clocks are met in, so the note says which comes first and why. The **policyholders** need a notice they can act on: what happened (nature, extent, timing), the likely consequences, what Sagarmala has done, what they can do, and who to contact. Health data needs extra care: say plainly what was seen, without frightening people more than the facts do.

```tool report
{"tpl": "escalation", "title": "Note to the Board: health declarations exposed on PolicyDesk", "text": "# Note to the Board: health declarations exposed on PolicyDesk\n\n## The ask\n\nPlease note this breach tonight and approve: (1) this order: CERT-In and IRDAI first, by 22:00 UTC tonight (03:30 IST Sunday), because they are the law and the shortest; then the Data Protection Board's first notice and each person, without delay; the insurer partners by Sunday 16:00 UTC under the contract, which can't delay the others; the Board's detailed report, and the ICO if UK GDPR applies, by Tuesday 23 November 16:00 UTC; (2) a free helpline and a named contact for the 1,325 people affected; (3) an external review of how PolicyDesk releases are tested before the next release.\n\n## Severity and why\n\nHigh. 1,306 health declarations: medical history, height and weight, smoker or not, date of birth and address. Health data can be used against people for insurance, jobs and fraud.\n\n## What we know\n\n- On 20 November 2027, 14:22 to 15:49 UTC, one client (203.0.113.77) logged in as policyholder P-58213 downloaded 1,486 documents of 1,325 other policyholders, in order of document number.\n- The cause: release 7.1 on 9 November removed the check that a document belongs to the person asking. We searched back to 9 November: no other client did this.\n- A policyholder told us by email at 16:00 UTC. Release 7.1 is rolled back since 18:40 UTC; the address is blocked and the session revoked.\n\n## What we don't know\n\n- Who is behind 203.0.113.77. A policyholder says a script was posted on a forum, so others may have copies.\n\n## Impact so far\n\n1,325 people: 1,238 in India, 38 in the UAE, 36 in the UK (Kestrel Row staff) and 13 in Singapore. 180 PAN copies as well. No payment details or passwords.\n\n## What I've done\n\nCERT-In filed 17:30 UTC; the IRDAI report is with the Head of compliance for 22:00 UTC; the DPO is sending the Data Protection Board's first notice tonight; the notice to policyholders is drafted. Release 7.1 rolled back at 18:40 UTC.\n\n## Evidence\n\nportal_access.log, exposed_documents.csv and the security mailbox, preserved with hashes; the CERT-In reference is in the filing.", "n": 7, "blank": ["text"]}
```

Write the notice to policyholders in a Notes cell.

<details><summary>Model notice to policyholders</summary>

Subject: Someone saw the health form you gave Sagarmala

On Saturday 20 November 2027, between 7:52 and 9:19 in the evening, a fault in our PolicyDesk portal let one person download other people's documents. Your health declaration was one of them.

What they saw: your name, date of birth, address, the medical history you declared, your height and weight, and whether you smoke. They did not see your bank or card details or your password.

What could happen: someone may contact you pretending to be an insurer, a hospital or Sagarmala, and may use these details to sound genuine.

What we have done: we closed the fault the same night, blocked the person responsible, and reported it to CERT-In, IRDAI and the Data Protection Board. Your insurance cover is not affected.

What you can do: Sagarmala and your insurer will never ask you for an OTP, a PIN or a payment to "protect" your policy. If someone does, end the call and ring us.

Questions: call 1800 000 7700 (free, 8 am to 8 pm, every day) or write to dpo@sagarmala.example. Leela Iyengar, Data Protection Officer, will answer.

</details>

- [ ] Board note: the ask first, then which clock comes first and why
- [ ] Notice: all five parts, in plain words, sent through the account and the registered contact
- [ ] Notice: no medical words the reader doesn't need
- [ ] A contact who can actually answer

?> How many affected policyholders live outside India? :: 87
