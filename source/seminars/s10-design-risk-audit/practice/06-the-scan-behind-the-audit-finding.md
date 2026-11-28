## 6. The scan behind the audit finding

Audit finding IA-2026-19 is about pacs01. Run this month's scan of the TeleConsult and imaging servers yourself (scan/), in the window IT agreed, and decide every finding: confirmed, false positive with proof, or accepted risk with an owner and a review date. Then add the accepted risk to the register.

```tool vulnscan
{"type": "cred", "where": "inside", "crit": 0, "kev": ["AV-2002@10.30.6.15:0"], "accepted": ["AV-1803@10.30.6.15:104"], "n": 6, "blank": ["kev", "accepted"]}
```

- [ ] One known-exploited finding: which audit item is it, and why can't it be accepted quietly?
- [ ] The DICOM port on pacs01: the scanners and the radiology PCs on the imaging VLAN need it. Accept it, owner Head of Radiology, review 2027-06-30
- [ ] The OpenSSH finding on consult-api: is it the same false positive as at Banyan? Read the installed package
- [ ] Then the register below: Add from the scanner (reload the page if the button isn't there)

```tool risk
{"n": 2, "blank": []}
```

?> Which check ID is the known-exploited finding on pacs01? :: AV-2002

?> What score (likelihood × impact) does the register give the accepted DICOM risk? :: 6

?> Is the OpenSSH finding on consult-api a false positive? (yes / no) :: no

<details><summary>Model note</summary>

**Scan, 22:00, credentialed.** 4 hosts, 6 findings: 4 high, 2 medium. At 14:00 the scanner warns about records-db (a database).

- **AV-2002 MS17-010 missing on pacs01 (High 8.1, known exploited): confirmed.** It is IA-2026-19. It can't be accepted with a click: it goes into an exception with compensating controls (step 8). AV-1201 (SMBv1 on) is the same root cause.
- **AV-1001 on consult-api: real.** The scan account read openssh-server 1:8.9p1-3ubuntu0.6; Ubuntu's fix is 3ubuntu0.10. Not the Banyan false positive. Patch this week.
- **AV-1803 DICOM on pacs01 (Medium 6.5): accepted risk**, Head of Radiology, review 30 June 2027 (the replacement date), control: imaging VLAN only. In the register: likelihood 2, impact 3, score 6.
- AV-1301 (records-db reachable) and AV-1101 (doctor portal login page) confirmed.

The register: the 4 starter rows plus the DICOM risk = 5 rows.

</details>
