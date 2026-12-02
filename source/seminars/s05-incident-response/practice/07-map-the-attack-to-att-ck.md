## 7. Map the attack to ATT&CK

Map every step on both nights to one technique, with the evidence. Fill in the table yourself this time: the first row is done for you.

```tool ioc
{"attack": ["T1190", "T1133", "T1021.001", "T1087.002", "T1135", "T1552.001", "T1059.001", "T1105", "T1036.005", "T1070.006", "T1547.001", "T1078", "T1567.002", "T1021.002", "T1569.002", "T1490", "T1486", "T1657"], "blank": ["iocs", "attack"]}
```

| Time (UTC) | Step | Technique | Evidence |
|---|---|---|---|
| Tue 20:49 | VPN session taken over without a password (LAB-2026-0412) | T1190, T1133 | vpn.log |
| Tue 20:58 | | | |
| Tue 21:00 | | | |
| Tue 21:04 | | | |
| Tue 21:06 | | | |
| Tue 21:12 | | | |
| Tue 21:14 to 23:06 | | | |
| Tue 21:20 | | | |
| Wed 22:09 | | | |
| Wed 22:31 | | | |
| Wed 22:32 | | | |

- [ ] Every row has a technique and a piece of evidence
- [ ] Mark the techniques on the heatmap
- [ ] Which one step, if blocked, would have stopped the theft? Which one would have stopped only the encryption?

?> Which ATT&CK technique ID is exfiltration to cloud storage? (with the sub-technique) :: T1567.002

?> Which ATT&CK technique ID is a password found in a file? (with the sub-technique) :: T1552.001
