## 6. Check the indicators

Check every address, domain and app against `intel.json` and the allow list, then map the behaviour to ATT&CK. Note that changing r.haddad's password does **not** remove the app: its token keeps working until the consent is removed.

- [ ] Indicators from the sign-in and audit logs
- [ ] Which are on the feed, which are new, which are allowed?
- [ ] Map the behaviour: push spam, a cloud account, a forwarding rule, a hiding rule, an app token

```tool ioc
{"attack": ["T1621", "T1078.004", "T1114.003", "T1564.008", "T1528"], "blank": ["iocs", "attack"]}
```

?> Which domain does the app send its sign-in tokens to? :: auth.docuview-sync.example

?> What verdict does the feed give the address the app worked from? :: malicious
