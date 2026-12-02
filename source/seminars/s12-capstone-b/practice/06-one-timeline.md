## 6. One timeline

Put the VPN, the server, the network and the cloud on one clock. Then decide: one incident or two? Look for anything shared: an address, an account, a host, a key.

```tool timeline
{"keys": ["vpn.log#13@1828226832", "eventlogs/wms-app01-Security.jsonl#5@1828227494", "zeek/conn.log#7@1828229441", "eventlogs/wms-app01-Security.jsonl#8@1828229890", "cloud/audit.json#14@1828234931", "cloud/audit.json#16@1828235102", "cloud/audit.json#19@1828235765"], "n": 7, "blank": ["keys"]}
```

- [ ] Star the insider's login, export, upload and clean-up
- [ ] Star the key's first call, the archive download and the address read
- [ ] Write one line: what links them, or what shows they aren't linked

?> How many minutes passed between the end of d.ghosh's VPN session and the key's first call from 198.51.100.140? (whole minutes) :: 78

?> How many separate incidents are there? :: 2

<details><summary>Model note</summary>

Two incidents. A: an outsider at 198.51.100.140 used the key from the app, 03:02 to 03:31, in the cloud only. B: d.ghosh, on his own MFA-protected account, exported Kolkata orders on wms-app01 and uploaded them at 01:30, then logged off at 01:44. Nothing is shared: different addresses, accounts, systems and data paths, and 78 minutes apart. The only link is the night and the fact that both touch customer data, which is why they look like one.

</details>
