## 5. Least privilege for the pipeline

Cut ci-builder down to what its job needs, add a guardrail, close the recordings bucket, and replay until the attacker gets nothing and the deploys still work.

```tool cloudiam
{"pol": "{\n \"account\": \"kitaab-prod\",\n \"identities\": [\n  {\n   \"name\": \"ci-builder\",\n   \"type\": \"user\",\n   \"note\": \"used by the CI runners (egress 203.0.113.30) to deploy video-api\",\n   \"policies\": [\n    {\n     \"name\": \"deploy-video-api-only\",\n     \"statements\": [\n      {\n       \"effect\": \"Allow\",\n       \"actions\": [\n        \"DeployService\"\n       ],\n       \"resources\": [\n        \"service/video-api\"\n       ],\n       \"conditions\": {\n        \"source_ip\": [\n         \"203.0.113.30/32\"\n        ]\n       }\n      }\n     ]\n    }\n   ]\n  },\n  {\n   \"name\": \"meera\",\n   \"type\": \"user\",\n   \"note\": \"Meera Joshi, CTO\",\n   \"policies\": [\n    {\n     \"name\": \"admin\",\n     \"statements\": [\n      {\n       \"effect\": \"Allow\",\n       \"actions\": [\n        \"*\"\n       ],\n       \"resources\": [\n        \"*\"\n       ]\n      }\n     ]\n    }\n   ]\n  }\n ],\n \"org_guardrails\": [\n  {\n   \"name\": \"keys-need-mfa\",\n   \"statements\": [\n    {\n     \"effect\": \"Deny\",\n     \"actions\": [\n      \"CreateAccessKey\"\n     ],\n     \"resources\": [\n      \"*\"\n     ],\n     \"conditions\": {\n      \"mfa\": false\n     }\n    }\n   ]\n  }\n ],\n \"buckets\": [\n  {\n   \"name\": \"kitaab-recordings\",\n   \"public_read\": false,\n   \"encrypted\": true,\n   \"versioning\": true,\n   \"access_logging\": true,\n   \"note\": \"recordings of live classes with students, meant to be private\"\n  },\n  {\n   \"name\": \"kitaab-thumbnails\",\n   \"public_read\": true,\n   \"encrypted\": true,\n   \"versioning\": true,\n   \"access_logging\": true,\n   \"note\": \"course thumbnails for the website, meant to be public\"\n  }\n ]\n}\n", "n": 0, "broken": 0, "files": ["cloud/policies.json"], "blank": ["pol"]}
```

?> Before your change, how many of the attacker's actions are allowed? :: 8

?> After it, how many normal actions are broken? :: 0

<details><summary>Model note</summary>

Before: 8 of 8 attacker actions allowed (ci-builder is an administrator). After: ci-builder may only DeployService on service/video-api from 203.0.113.30; a guardrail denies CreateAccessKey without MFA; kitaab-recordings is private, versioned and logged. 0 of 8 attacker actions, 0 of 5 normal actions broken. But least privilege doesn't fix the cause: the preview job must run outside contributors' code with plain pull_request and no secrets, and CI should get short-lived credentials at deploy time only.

</details>
