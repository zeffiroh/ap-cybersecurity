## 3. Rebuild two nights on one timeline

This case runs over two nights. Put every log on one clock and find both visits. Look closely at the VPN log: one kind of line you saw at Garnet is missing before each of the attacker's sessions.

```tool timeline
{"keys": ["vpn.log#5@1794948571", "vpn.log#6@1794948662", "eventlogs/disp-ws07-Security.jsonl#2@1794949130", "eventlogs/fs01-Security.jsonl#3@1794949459", "firewall.log#3@1794950049", "firewall.log#8@1794959999", "eventlogs/fs01-System.jsonl#1@1795039787", "process.csv#24@1795041140"], "n": 8, "blank": ["keys"]}
```

- [ ] When did the attacker get in on Tuesday, and through what? Was there a password check?
- [ ] When did the data start leaving, and when did the last upload start?
- [ ] When did they come back, and what did they do on fs01?
- [ ] Star the key events and download the timeline

?> At what time (UTC, HH:MM:SS) did Tuesday's VPN session start? :: 20:51:02

?> Which outside address sent the VPN requests and served the toolkit? :: 198.51.100.61

?> How many whole hours passed between the first upload and the first renamed file? :: 25
