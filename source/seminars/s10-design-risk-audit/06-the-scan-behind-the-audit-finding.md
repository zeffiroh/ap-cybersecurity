## 6. The scan behind the audit finding

Control 8.8 says Banyan scans every week, and audit finding IA-2026-07 says three criticals are overdue. Run this week's scan yourself and decide each finding: **confirmed**, **false positive** (with proof), or **accepted risk**. An accepted risk is a decision a named person signs, with a date to look at it again, and it belongs in the risk register next to the others.

The asset list and the scan account are in scan/. IT's rule: scans of the office servers run in the evening window, from 22:00.

```tool vulnscan
{"type": "cred", "where": "inside", "crit": 1, "kev": ["AV-2001@10.20.1.20:0"], "accepted": ["AV-1203@10.20.1.30:3389"], "confirmed": ["AV-2001@10.20.1.20:0"], "n": 7, "blank": ["kev", "accepted", "confirmed"]}
```

- [ ] A credentialed scan in the 22:00 window. Which overdue audit item does the critical finding match?
- [ ] Mark the critical finding **Confirmed**. Try marking it Accepted risk first and read the warning
- [ ] Remote Desktop on jump01: the admins reach every server through this one host, on purpose. Mark it **Accepted risk**, owner IT manager (A. Fernandes), review date 2027-02-28, and the reason: RDP is allowed only on the jump host, from the VPN, with MFA
- [ ] Then open the Risk register below and press **Add from the scanner** (if the button isn't there, reload the page so the register sees the scanner's decision)

```tool risk
{"n": 3, "blank": []}
```

> Hint: The scanner gives an accepted risk a likelihood from what it knows (known exploited 5; EPSS of 0.1 or more 3) and an impact from its severity (High 4). Check them: the register is yours, not the scanner's.

?> Which check ID on reports01 matches audit item VM-318 (reporting server, remote code execution)? :: AV-2001

?> What score (likelihood × impact) does the register give the accepted Remote Desktop risk? :: 12

?> How many rows does the register have after you add it? :: 5

<details><summary>Model note</summary>

**Weekly scan, 16 November 2026 22:00, credentialed.** 6 hosts, 7 findings: 1 critical, 2 high, 4 medium. A scan at 14:00 warns about db01 (a production database).

- **AV-2001 Log4Shell on reports01 (Critical 10.0, known exploited): confirmed.** This is VM-318. log4j-core 2.14.1 sits in /opt/reports/lib. Accepting it shows a warning: attackers use it now. It goes into exception EX-2026-04 (step 8) only with compensating controls and the CISO's signature.
- **AV-1203 Remote Desktop on jump01 (High 7.5): accepted risk.** The jump host is the one place RDP is meant to be. Owner A. Fernandes (IT manager), review 28 February 2027, control: RDP only from the VPN, with MFA. In the register: likelihood 3, impact 4, score 12, medium, treatment accept.
- **Not affected:** AV-1001 on reports01. The scan account read openssh-server 1:8.9p1-3ubuntu0.10, Ubuntu's fixed package (USN-6859-1).
- **What the scanner can't see:** VM-311 (the admin console's web framework) and VM-322 (VPN firmware). It sees their login pages (AV-1101) and the old nginx (AV-1111), not the flaws. A clean scan isn't a clean bill of health.

The register now has the product team's 4 rows plus the accepted RDP risk: 5 rows, 3 of them high (score 15 or more).

</details>
