## 1. Brief, custody, plan

A new case: Nilachal MedKart, an online pharmacy in Kolkata. Read the README and the on-call notes, hash everything, and write your plan. The notes mention two things that happened in one night. Before you decide they are one incident, write down what would prove it either way.

- [ ] Every file hashed
- [ ] Each detection time written down, in UTC
- [ ] A plan: what you'll look at, in what order, and what would show one incident or two

?> How many evidence files are there? :: 12

?> At what time (UTC, HH:MM) did MedKart notice the cloud alert? :: 05:18

?> At what time (UTC, HH:MM) did MedKart notice the upload from wms-app01? :: 06:40

<details><summary>Model note</summary>

Twelve files, hashed before anything else. Two things were noticed: the cloud alert, acknowledged at 05:18, and the 180 MB upload from wms-app01, found at 06:40. Each one starts its own clock if it turns out to be a separate incident. Plan: the app strings and the cloud audit for the key; the VPN log, Zeek and wms-app01's Security log for the upload; then one timeline, to see whether any address, account or host links the two.

</details>
