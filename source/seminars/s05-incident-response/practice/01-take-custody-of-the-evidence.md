## 1. Take custody of the evidence

A new case: FrostLine Cold Chain in Nagpur. Before you read anything, hash every file and start the chain of custody. Two of the files were copied from the machines after the incident team took over: say so in their custody entries.

```tool hex
{"file": "suspect/README-FROST.txt", "sha256": "d004eaa37ad12cac8b4cd1034fbf59c98c1140acc4ad32e145835094ba659dd9", "n": 0, "custody": [], "blank": ["sha256"]}
```

- [ ] Hash every file (the Linux cell)
- [ ] In the Hex tool, hash the ransom note and add a custody entry
- [ ] Add custody entries for lk.strings.txt and bkagent.conf.txt
- [ ] Download the chain of custody

?> How many evidence files are there, including the README and the tabletop? :: 19

?> What are the first 8 characters of the ransom note's SHA-256? :: d004eaa3

?> At what UTC time (HH:MM) was disp-ws07's disk imaged? :: 00:20
