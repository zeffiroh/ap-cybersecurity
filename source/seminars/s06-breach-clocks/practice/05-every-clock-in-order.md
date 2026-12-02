## 5. Every clock in order

Two regulators want a report inside six hours, a contract wants one inside a day, and two data protection laws want a detailed report inside 72 hours. Put every clock that applies in one table, in the order they fall due, with an owner. Use the CERT-In tool's **Notification clocks** panel and the compliance note in the README.

| # | Who | Rule | Due (UTC) | Owner | Status |
|---|---|---|---|---|---|

- [ ] Every clock that applies, none that don't (is the RBI one of them?)
- [ ] One owner for each
- [ ] Due times in UTC, with the day
- [ ] Which comes first, and why the Board note must say so

?> Which regulator besides CERT-In must be told by 22:00 UTC? :: IRDAI

?> On which date is the detailed report to the Data Protection Board due? (YYYY-MM-DD) :: 2027-11-23

?> By what date must the insurer partners be told under the contract? (YYYY-MM-DD) :: 2027-11-21

<details><summary>Model notification order</summary>

| # | Who | Rule | Due (UTC) | Owner | Status |
|---|---|---|---|---|---|
| 1 | CERT-In | 6 hours from noticing | Sat 20 Nov 22:00 | CISO | Filed 17:30, update after rollback |
| 2 | IRDAI | 6 hours from noticing, IRDAI format (compliance note) | Sat 20 Nov 22:00 | Head of compliance | Due |
| 3 | Data Protection Board, first notice | Without delay | Sat 20 Nov, tonight | DPO | Due |
| 4 | Each affected policyholder (1,325) | Without delay, through the account or registered contact | From Sun 21 Nov morning IST | DPO with customer care | Notice drafted |
| 5 | Insurer partners | 24 hours (contract) | Sun 21 Nov 16:00 | CEO's office | Due |
| 6 | ICO (UK GDPR), if Legal confirms it applies | 72 hours from becoming aware | Tue 23 Nov 16:00 | DPO with UK counsel | Asking Legal |
| 7 | Data Protection Board, detailed report | Within 72 hours | Tue 23 Nov 16:00 | DPO | Drafting |

Not on the list: the RBI (Sagarmala isn't an RBI-regulated entity) and an EU authority (no EU residents). The contract clock is real but comes after the two legal six-hour clocks, and nothing in it can delay them.

</details>
