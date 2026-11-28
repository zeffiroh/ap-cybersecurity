## 2. Recon, inside the lines

Scan only what's in scope. Name each address on the command line, so you can't accidentally sweep the whole range and hit the payment host. Then look at what you found.

- [ ] Which services run on each in-scope host, with which versions?
- [ ] Which one looks like it shouldn't be on the internet?
- [ ] What did you find in the staging JavaScript file?

> Hint: A "debug" API on port 8080 is a classic staging leftover. Read the saved app.bundle.js: developers leave things in bundles that everyone can download.

?> Which port does the staging debug API listen on? :: 8080

Now the **Vulnerability scanner**. The letter says automated scanners need asking first, so read **scan-approval.txt**: Ritu's written yes, with conditions. The scanner fills Targets from the asset list with `192.0.2.0/24`. Press **Scan** as it is, and read why it refuses. Then write the two addresses the email names, keep **Safe scan, no sign-in**, scan from **the internet**, at the time the email allows, and scan again.

```tool vulnscan
{"type": "safe", "where": "internet", "crit": 0, "kev": [], "fp": ["AV-1001@192.0.2.10:22"], "n": 2, "blank": ["crit", "kev", "fp"]}
```

- [ ] The scan ran on 192.0.2.10 and 192.0.2.11 only, from the internet, in the time Ritu agreed
- [ ] Open each finding and read its plugin output and "How it was found"
- [ ] The OpenSSH finding: what does the package suffix in the banner say? Mark it with a reason that someone else can check
- [ ] Record the scan settings and the time in your notes, next to the nmap command

> Hint: The banner `OpenSSH 9.2p1 Debian 2+deb12u3` ends in Debian's package number. Debian fixed regreSSHion in `1:9.2p1-2+deb12u3` without changing 9.2p1. You have no scan account here, so the banner is the best proof you have: say so, and ask NimbuMart to confirm the installed package.

?> Which address does the scanner refuse when Targets is left as 192.0.2.0/24? :: 192.0.2.12

?> How many findings does the safe scan of the two staging hosts show? :: 2

?> Which finding is very likely a false positive? (check ID) :: AV-1001

<details><summary>Model note</summary>

**Scan, Wed 18 Nov 2026 14:00 IST** (in office hours, as scan-approval.txt asks). Safe checks, no sign-in, from the internet. Targets `192.0.2.10 192.0.2.11`. The first try with `192.0.2.0/24` was refused by the scanner: 192.0.2.12 (pay.nimbu.shop) isn't authorised. Nothing was sent to it.

| Finding | Host | Verdict |
|---|---|---|
| AV-1110 Debug mode on a web application (High 8.2) | api-staging:8080, internet | Confirmed. The same debug port nmap found. Goes into NM-03. |
| AV-1001 OpenSSH regreSSHion, CVE-2024-6387 (High 8.1) | shop-staging:22, internet | Very likely a false positive: banner suffix `2+deb12u3` is Debian's fixed package. Banner-only, so NimbuMart should confirm with `dpkg -l openssh-server`. Not raised as a finding. |

</details>
