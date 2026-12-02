Kaveri Voice Services, Ambattur, Chennai. Inbound customer support for two banks and a telecom company, 1,100 agents.
Wednesday 25 November 2026. All times UTC (India is UTC+5:30).

Active Directory domain KAVERI (kaveri.lan)       Cloud account kaveri-prod (office egress 203.0.113.70, also used by the CI runner)
dc01      10.80.1.10    domain controller
build01   10.80.1.30    CI runner: builds and deploys the IVR prompts and the call-routing function
ivr01     10.80.1.40    IVR integration server, runs as svc-ivr
qa-pc12   10.80.3.42    quality analyst PC, used by d.karthik

What happened, as far as we know at 10:30: d.karthik says she typed her password into a "QA scorecard" page on Monday.
At 08:40 UTC (14:10 in Chennai) the cloud team saw a new access key on the CI deploy account that nobody had made.

What you have:
  identity/users.csv, identity/ad_edges.csv   directory export and the relationship graph (who can control what)
  eventlogs/dc01-Security.jsonl, eventlogs/build01-Security.jsonl
  captured/zeek-kerberos.log                  Zeek's Kerberos log from the server network sensor
  captured/build01-config-toml.txt            the CI runner's config file, with the cloud key
  cloud/policies.json, cloud/audit.json       the cloud account's identities and audit trail
