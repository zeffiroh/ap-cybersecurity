## 6. Scan the staging network

Scan Kitaab's staging network (staging/) in the agreed window. Compare a safe scan with a credentialed one, then send what's real to patch priority.

```tool vulnscan
{"type": "cred", "where": "inside", "crit": 1, "kev": ["AV-2001@10.50.3.20:0"], "fp": ["AV-1001@10.50.3.10:22", "AV-1001@10.50.3.20:22"], "n": 4, "blank": ["crit", "kev", "fp"]}
```

?> How many findings does the safe scan show? :: 5

?> How many findings does the credentialed scan show? :: 4

?> Which check ID is the known-exploited finding? :: AV-2001

<details><summary>Model note</summary>

Safe scan: 5 findings, including two OpenSSH regreSSHion matches from the banners. Credentialed scan: 4. The scan account read openssh-server 1:8.9p1-3ubuntu0.10 on both hosts, Ubuntu's fixed package (USN-6859-1), so both OpenSSH findings move to "not affected". What the safe scan couldn't see: log4j-core 2.12.1 inside the transcoder (/opt/transcoder/lib): Log4Shell, critical 10.0, known exploited. Also: the transcoder's debug admin page on 9000 (AV-1110 and AV-1101) and Redis reachable on cache-stg (AV-1301). Send AV-2001, AV-1110 and AV-1301 to patch priority, owner platform.

</details>
