NEELKURINJI COLLEGE OF ARTS AND SCIENCE, KOCHI
Ticket IT-509: half-yearly access review before the university audit
Raised by: George Mathew, IT head, Tuesday 24 November 2026

What is attached
  users.csv          every account in the college's Windows domain, exported on 24 November
  relationships.csv  who is in which group, and which groups control which computers and accounts

The university's IT audit team visits on 10 December. Before then, please review every account,
decide what to keep and what to change, and look for any way an ordinary account could take over
the domain controller, dc01.

Notes from HR and IT
1. The website company's contract ended on 31 March 2026. They no longer work for us.
2. Dr Susan Kurian joined as Principal in June. The old IT head gave her account Domain Admin
   "so she can sign the exam results". The exam software only needs her to be in Exam-Cell.
3. it.emergency is our emergency access ("break-glass") account. Its password and security key
   are sealed in an envelope in the Principal's safe. It is only used if every other admin account
   stops working. Nobody has needed it since the quarterly test on 14 August, and that is how it
   should be. It has MFA with a hardware security key.
4. Aditi Menon is a final-year BCom student doing a paid internship in the Exam Cell until
   15 December. She enters internal marks every day until then. HR's leaver process disables her
   account on her last day.
5. The library catalogue runs on the service account svc-libsys. It only needs to read and write
   its own database. Nobody remembers why it was put in Backup-Operators.
6. svc-backup runs the nightly backup. It needs Backup-Operators.
7. adm.george is George's separate admin account; george.m is his everyday account. That is on purpose.

Decisions you can make for each account
  Keep, Remove some groups, Require MFA, Disable, Delete.
Disable rather than delete anyone who has left: the audit team wants to see what the account did.
