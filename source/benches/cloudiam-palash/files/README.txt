PALASH DIAGNOSTICS, KOLKATA - CLOUD TICKET CLD-1124-03
Tue 24 Nov 2026 10:05 IST, opened by Sneha Ghosh (IT administrator)

At 09:40 I found a file called README-RESTORE.txt in our patient-reports
bucket asking for money "or the reports go public". The bucket policy was
changed at night too. Our auditor says the lab system's access key was in a
config file that a support engineer pasted into a public forum post last week.

What we run in the cloud:
  patient-reports  finished lab reports (PDF), one per patient visit
  lab-website      the public website's images and price list
  lis-backups      nightly backups of the lab system

Who should be doing what:
  report-uploader  ONLY uploads finished reports (PutObject) into
                   patient-reports, ONLY from the lab system lis01 on our
                   network 10.8.1.0/24. Nothing else.
  portal-app       reads reports for patients who sign in to the portal. It
                   is busy in the evening when reports come out; that's normal.
  sneha.it         me, administration, always with MFA, from the office.
  lab-sync         nobody here made this account.

What I need: change the policies so everything the attacker did would now be
denied, and every normal action in the log still works. Replay the audit log
to prove it. Then fix the bucket.

Files on this bench:
  cloud/policies.json  identities, policies, guardrails and buckets
  cloud/audit-nov.json the audit log for 23 and 24 Nov (times in IST)
