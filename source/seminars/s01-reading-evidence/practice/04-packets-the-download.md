## 4. Packets: the download

The capture is the core switch mirror from 21:00:00 UTC, so the Time column is seconds after 21:00. Find every HTTP request, then everything to and from the download server, and match each request to the command that made it.

```tool packets
{"file": "capture.pcap", "f": "http.request", "n": 2, "blank": ["f"]}
```

```tool packets
{"file": "capture.pcap", "f": "ip.addr==203.0.113.45", "n": 4, "blank": ["f"]}
```

- [ ] Which two files were fetched, from which host name?
- [ ] Which program fetched each one? Match it to auth.log and r.sh
- [ ] What kind of file came back each time?

?> Which host name served /r.sh? :: mirror.krishiupdates.example

?> Which User-Agent fetched /ml-sync? :: Python-urllib/3.10

?> How many seconds after /r.sh was /ml-sync requested? :: 29
