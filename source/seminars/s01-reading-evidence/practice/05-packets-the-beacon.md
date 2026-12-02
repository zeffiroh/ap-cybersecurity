## 5. Packets: the beacon

After the download there is no TLS to the attacker at all. The program still checks in: look at what mcs01 asks the co-op's own DNS server. Long, random-looking names under one domain, asked at a fixed interval, are a **DNS tunnel**: the question carries data out and the answer carries instructions back.

```tool packets
{"file": "capture.pcap", "f": "dns.qry.name contains d.krishiupdates", "n": 24, "blank": ["f"]}
```

```tool packets
{"file": "capture.pcap", "f": "dns.qry.name contains d.krishiupdates and ip.src==10.40.1.15", "n": 12, "blank": ["f"]}
```

- [ ] When does each check-in start, and how many queries does each one send?
- [ ] Does the interval match the cron line?
- [ ] Compare with the other DNS in the capture (the portal, NTP, the download server): why are those normal?

?> What record type do the check-ins ask for? :: TXT

?> How many queries does each check-in send? :: 3

?> How many seconds apart are the check-ins? :: 300

?> At what UTC time (HH:MM) is the last check-in in the capture? :: 21:25
