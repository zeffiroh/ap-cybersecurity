## 8. Write the audit exception

IA-2026-19 can't be fixed by patching: the imaging vendor hasn't certified the update, and patching a medical device uncertified ends its support. Write the exception in a Notes cell: what isn't met, why, the risk meanwhile, compensating controls, owner, expiry, approval.

?> How many days past the 15-day target is the MS17-010 update on pacs01? :: 199

<details><summary>Model exception</summary>

**Exception EX-2026-11 to control 8.8 (vulnerability management)**  ·  Responds to audit finding IA-2026-19

**What isn't met:** pacs01 is missing MS17-010 (CVE-2017-0144, known exploited) and has SMBv1 on, 199 days past the 15-day target.

**Why:** the imaging vendor hasn't certified the update; installing it uncertified ends support of a medical device. A replacement archive is planned for June 2027.

**Risk while open:** a worm or ransomware that reaches the imaging VLAN could take pacs01 and the images with it, and stop radiology.

**Compensating controls (from 25 November):** SMB (445) to and from pacs01 blocked at the VLAN edge, except from the one radiology admin PC; the vendor asked in writing for a certified update or a supported way to turn SMBv1 off; daily SOC review of pacs01's connections; an offline copy of the image store, restore tested.

**Owner:** Head of Radiology.  **Expires:** 30 June 2027 or when the archive is replaced, whichever is first. No renewal without a new review.

**Approved:** CISO and the risk owner (Head of Radiology), with the Medical Director informed.

</details>

- [ ] A compensating control for the open item
- [ ] An expiry date, not "until fixed"
- [ ] Approved by the risk owner, not only by IT
