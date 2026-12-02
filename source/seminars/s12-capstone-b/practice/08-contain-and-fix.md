## 8. Contain and fix

Two incidents, two containment lists. Order each, then prove the cloud fix with a replay: the attacker's calls must all fail, and phones must still upload.

```tool cloudiam
{"pol": "{\n \"account\": \"medkart-prod\",\n \"identities\": [\n  {\n   \"name\": \"app-uploads\",\n   \"type\": \"user\",\n   \"note\": \"key MKA7Q2ZC4R8VNX31 revoked; app 4.3 goes back to one-time upload links. Until then: upload photos only\",\n   \"policies\": [\n    {\n     \"name\": \"upload-photos-only\",\n     \"statements\": [\n      {\n       \"effect\": \"Allow\",\n       \"actions\": [\n        \"PutObject\"\n       ],\n       \"resources\": [\n        \"bucket/rx-uploads/2*\"\n       ]\n      }\n     ]\n    }\n   ]\n  },\n  {\n   \"name\": \"rx-archiver\",\n   \"type\": \"user\",\n   \"note\": \"nightly job in the office: zips the month's prescriptions into rx-uploads/archive/\",\n   \"policies\": [\n    {\n     \"name\": \"archive-write\",\n     \"statements\": [\n      {\n       \"effect\": \"Allow\",\n       \"actions\": [\n        \"PutObject\"\n       ],\n       \"resources\": [\n        \"bucket/rx-uploads/archive/*\"\n       ],\n       \"conditions\": {\n        \"source_ip\": [\n         \"203.0.113.90/32\"\n        ]\n       }\n      }\n     ]\n    }\n   ]\n  },\n  {\n   \"name\": \"r.das\",\n   \"type\": \"user\",\n   \"note\": \"cloud administrator\",\n   \"policies\": [\n    {\n     \"name\": \"admin\",\n     \"statements\": [\n      {\n       \"effect\": \"Allow\",\n       \"actions\": [\n        \"*\"\n       ],\n       \"resources\": [\n        \"*\"\n       ],\n       \"conditions\": {\n        \"mfa\": true\n       }\n      }\n     ]\n    }\n   ]\n  }\n ],\n \"org_guardrails\": [\n  {\n   \"name\": \"protect-audit-trail\",\n   \"statements\": [\n    {\n     \"effect\": \"Deny\",\n     \"actions\": [\n      \"StopLogging\",\n      \"DeleteTrail\"\n     ],\n     \"resources\": [\n      \"*\"\n     ]\n    }\n   ]\n  },\n  {\n   \"name\": \"no-new-keys-for-apps\",\n   \"statements\": [\n    {\n     \"effect\": \"Deny\",\n     \"actions\": [\n      \"CreateAccessKey\"\n     ],\n     \"resources\": [\n      \"identity/app-*\"\n     ]\n    }\n   ]\n  }\n ],\n \"buckets\": [\n  {\n   \"name\": \"rx-uploads\",\n   \"public_read\": false,\n   \"encrypted\": true,\n   \"versioning\": true,\n   \"access_logging\": true,\n   \"note\": \"prescription photos and monthly archives\"\n  }\n ]\n}", "n": 0, "broken": 0, "files": ["cloud/policies.json"], "blank": ["pol"]}
```

| Incident | Order | Action |
|---|---|---|
| A | 1 | Revoke key MKA7Q2ZC4R8VNX31; block 198.51.100.140 |
| A | 2 | Cut app-uploads down to uploading photos only, until app 4.3 |
| A | 3 | App 4.3: back to one-time upload links from the API, no key in the app; force the update |
| B | 1 | Disable d.ghosh's VPN and WMS access now; HR and Legal on the call |
| B | 2 | Keep wms-app01's logs and a disk image; ask the upload site to preserve and remove the file |
| B | 3 | Remove WMS-Reports and VPN access on the day notice is given; whole-zone exports need a ticket |

?> After the policy change, how many attacker actions are still allowed? :: 0
