NARMADA COLD CHAIN, AHMEDABAD
Refrigerated trucks and cold rooms for dairy, vaccines and frozen food.
64 trucks, 3 cold stores (Changodar, Aslali, Vatva).

Ticket SEC-0931, Wednesday 25 November 2026

From: Hetal Shah, the one developer
To:   the analyst on the bench

TempWatch is our own program. It reads the temperature sensors in every truck
and cold room, and since October it also takes card and UPI payments when a
customer books a cold room. The code lives in a private Git repository. On
Monday a new intern was given a copy of the whole repository on a pen drive,
and we found out he had also pushed it to his own public code-hosting account
for a college project. He deleted it the same evening.

Please scan the copy in repo\ (the code, the Git history, the packages and the
Dockerfile) and tell me:
  - which secrets are real and must be changed today,
  - which findings are not real (I think two are just examples),
  - which package must be upgraded.

Notes from me:
  - On Monday I moved the payment key out of config.py into an environment
    variable. I didn't change the key itself.
  - example.env is the template we give new developers. It has no real keys.
  - docs/setup.md quotes the cloud provider's own example key ID.
  - requirements.txt is what runs in production. advisories.json is the public
    advisory feed I downloaded this morning.
