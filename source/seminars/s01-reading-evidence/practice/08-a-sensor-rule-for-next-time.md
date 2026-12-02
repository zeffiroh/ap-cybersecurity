## 8. A sensor rule for next time

Write two IDS rules from what you found: one for the downloads, one for the check-ins. Run them on the capture. They must catch the bad traffic and stay quiet on the portal, NTP, the backup and the DNS server's answers.

```tool ids
{"rules": "alert http $HOME_NET any -> $EXTERNAL_NET any (msg:\"Script or program fetched by curl or Python\"; http.user_agent; pcre:\"/^(curl|Python-urllib)\\//\"; sid:1100011; rev:1;)\nalert dns $HOME_NET any -> any 53 (msg:\"Check-in under d.krishiupdates.example\"; dns.query; content:\"d.krishiupdates.example\"; sid:1100012; rev:1;)\n", "file": "capture.pcap", "n": 14, "blank": ["rules"]}
```

- [ ] The download rule catches both fetches
- [ ] The DNS rule catches every check-in question, once each, and not the answers
- [ ] No alert on the portal, NTP or the backup
- [ ] One line on what each rule would miss, and a rule that would last longer

> Hint: mcs01 asks the co-op's own DNS server, so the source is inside $HOME_NET. Point the rule at port 53, or each answer coming back counts too.

?> How many alerts do the two rules give on the capture? :: 14

?> How many of them come from the DNS rule? :: 12
