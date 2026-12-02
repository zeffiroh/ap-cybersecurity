## 1. Start the clock

A new case: Sagarmala Insurance Brokers in Mumbai, on a Saturday night. CERT-In's six hours run from when an incident is noticed **or brought to your notice**. Read the README and the security mailbox. Decide which moment starts the clocks, and say why. Everything in the mailbox is in IST.

- [ ] When did the downloading start, when did the email arrive, and when did someone read it?
- [ ] Which of those starts the clocks?
- [ ] When are the six-hour reports due, in UTC and in IST? Which date is that in Mumbai?

?> At what time (UTC, HH:MM) do the clocks start? :: 16:00

?> By what IST time (HH:MM) must CERT-In be told? :: 03:30

?> How many minutes did the email sit unread in the security mailbox? :: 35

<details><summary>Model note</summary>

The email reached security@ at 21:30 IST (16:00 UTC). That is when the breach was brought to Sagarmala's notice, so the clocks start then, not at 22:05 when Neha read it. A shared mailbox that nobody watches on a Saturday doesn't stop the clock. CERT-In and IRDAI are due at 22:00 UTC, which is 03:30 IST on Sunday 21 November. The 35 minutes the email sat unread are already spent.

</details>
