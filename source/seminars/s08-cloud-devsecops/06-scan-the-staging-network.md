## 6. Scan the staging network

The code scan read what's written in the repository. Now look at what is **running**: the staging network the pipeline deploys to, 10.40.2.0/24. The Vulnerability scanner reads the asset list (staging/hosts.txt) and, where the svc-scan account can sign in (staging/scan_creds.txt), the installed packages. The platform team agreed a window: tonight from 22:00.

```tool vulnscan
{"type": "cred", "where": "inside", "crit": 0, "kev": ["AV-2003@10.40.2.20:0"], "fp": [], "n": 5, "blank": ["crit", "kev"]}
```

- [ ] Set When to the agreed window before you scan. What does the scanner say if you scan the database at 14:00?
- [ ] Run a **credentialed** scan, then open each finding: how was it found (banner or local check)?
- [ ] The two OpenSSH findings: which one does the installed package prove, and which is simply old?
- [ ] Tick every finding that has a CVSS score and press **Send chosen to patch priority**. Step 7 ranks them with the register.

> Hint: regreSSHion on Debian 12 was fixed in package `1:9.2p1-2+deb12u3`. Compare that with what scan_creds.txt says cart-api-stg has installed. And a finding that is known to be exploited goes first, even with a lower score.

?> How many findings does the credentialed scan show? :: 5

?> Which finding is known to be exploited? (check ID) :: AV-2003

?> Which staging host runs an OpenSSH that is really vulnerable to regreSSHion, not just a banner match? (short host name) :: cart-api-stg

<details><summary>Model note</summary>

**Staging scan, Thu 12 Nov 2026 22:00 (agreed window), credentialed, from the scan appliance.** 3 hosts, 5 findings: 4 high, 1 medium. A scan at 14:00 warns that orders-db-stg runs a database: slow it down and the testers lose their day.

| Finding | Host | Verdict |
|---|---|---|
| AV-2003 sudo heap overflow, CVE-2021-3156 (High 7.8, known exploited) | worker-stg, local check | Confirmed: sudo 1.8.27-1+deb10u2 is before Debian's fixed 1.8.27-1+deb10u3. Any local user can become root. Rebuild the worker on a supported base image. |
| AV-1110 Debug mode (High 8.2) | cart-api-stg:3000 | Confirmed. Debug settings must never reach a shared environment: a gate item for step 8. |
| AV-1001 regreSSHion, CVE-2024-6387 (High 8.1) | cart-api-stg:22 | Confirmed: the installed package 1:9.2p1-2+deb12u2 is one before the fix (deb12u3). Not a false positive. |
| AV-1301 Database port reachable (High 7.3) | orders-db-stg:5432 | Confirmed: only cart-api-stg should reach it. |
| AV-1002 OpenSSH older than 8.0 (Medium 5.6) | worker-stg:22 | Confirmed: Debian 10 is past its long-term support. Same fix as AV-2003: a new base image. |

All five sent to CVSS and patch priority, owner: platform.

</details>
