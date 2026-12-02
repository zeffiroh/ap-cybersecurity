## 4. The roast in the logs

This is not a kerberoast. Normally an account must prove its password before the DC hands out a ticket (pre-authentication). An account with pre-authentication off gets a reply anyone can ask for and crack offline: AS-REP roasting. svc-ivr had it on. Find who turned it off, the request, and who turned it back on.

```tool events
{"file": "eventlogs/dc01-Security.jsonl", "ids": "4738, 4768", "q": "svc-ivr", "n": 5, "blank": ["ids", "src", "q"]}
```

- [ ] Who changed svc-ivr's account, and what changed?
- [ ] Which 4768 has pre-authentication type 0, from which address, with which cipher?
- [ ] How long was pre-authentication off?
- [ ] Find the same request in zeek-kerberos.log

?> Who turned off pre-authentication on svc-ivr? :: d.karthik

?> At what UTC time (HH:MM:SS) was pre-authentication turned back on? :: 06:43:40

?> Which cipher does Zeek show for the roasted reply? :: rc4-hmac
