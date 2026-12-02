## 7. Indicators and intel

Pull every indicator out of the evidence and check each one against both sources: the exporters' association alert (known_bad.txt) and the intel feed (intel.json). Then map the loader campaign to ATT&CK, step by step, from the email to the check-ins. Your intel note lists each indicator **defanged** (velotrade-gmbh[.]example), says which source knows it, and says block, watch or ignore.

- [ ] Extract indicators: domains, host names, addresses, hashes, the shortcut's machine ID
- [ ] Which are on the feed or the alert, and from which source?
- [ ] Which names look like a bad one but must not be blocked?
- [ ] Map the RFQ campaign to ATT&CK, from the email to the check-ins; add the fake GST notice
- [ ] Write the intel note

```tool ioc
{"attack": ["T1566.001", "T1566.002", "T1583.001", "T1204.002", "T1036.008", "T1059.001", "T1027", "T1105", "T1053.005", "T1071.001"], "blank": ["iocs", "attack"]}
```

?> Which source on the feed reported velotrade-gmbh.example? :: Engineering Exporters ISAC

?> Which IP address hosts drawings-share.example? :: 203.0.113.91

?> Which real customer domain must stay unblocked? :: velotrade.example
