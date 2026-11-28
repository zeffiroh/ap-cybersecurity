## 2. Recon, inside the lines

Read the asset list and the authorised addresses, then run the one scan the letter allows, inside its window.

```tool vulnscan
{"type": "safe", "where": "internet", "crit": 0, "kev": [], "confirmed": ["AV-1001@192.0.2.20:22"], "n": 3, "blank": ["crit", "kev", "confirmed"]}
```

- [ ] The default targets are refused: why, and for which addresses?
- [ ] One safe scan of 192.0.2.20, from the internet, in the window the letter gives
- [ ] The OpenSSH finding: in November the banner pointed to a false positive. What does this banner say?

?> How many addresses does the scanner refuse when Targets is left as 192.0.2.0/24? :: 2

?> How many findings does the safe scan of admin-staging show? :: 3

?> Is the OpenSSH finding on admin-staging likely real or a false positive? (real / false positive) :: real

<details><summary>Model note</summary>

**Scan, Tue 8 Dec 2026 22:00 IST** (the letter's one-hour window), safe, from the internet, target 192.0.2.20 only. The /24 was refused: 192.0.2.12 (pay) and 192.0.2.21 (cdn) aren't NimbuMart's to authorise.

- AV-1001 regreSSHion (High 8.1): banner `2+deb12u1`, before Debian's fixed `2+deb12u3`. Likely real. Ask NimbuMart to confirm with `dpkg -l openssh-server`; don't mark it a false positive.
- AV-1101 admin sign-in page reachable from the internet (Medium 6.8): the admin portal's staging copy is public.
- AV-1111 nginx 1.18 (Medium 4.8): old upstream version; check the distribution's support.

The support ticket holds a customer's token: that's step 5.

</details>
