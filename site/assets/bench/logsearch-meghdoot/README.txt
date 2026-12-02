MEGHDOOT & CO., CHARTERED ACCOUNTANTS, SURAT - IT TICKET MCA-1126-02
Opened: Thu 26 Nov 2026 09:40 IST by CA Hetal Shah's office (forwarded by Nilesh, office IT)

Meghdoot & Co. is a CA firm of 11 people in Athwa Lines, Surat. About 300 clients use our
portal (portal.meghdootca.example, server portal01) to upload Form 16 and download their
ITR-V and Form 26AS. Each client has one sign-in and a client number (CL....).

What happened
  - Client Hetal Shah (sign-in hetal.shah, client CL1041) got an email at 22:45 last night,
    25 Nov: "New sign-in to your Meghdoot portal account". She was asleep.
  - This morning client Rupal Trivedi (CL1046) called: someone phoned her quoting her PAN and
    her refund amount, which are on her ITR-V.

Please find out from the logs:
  1. How did someone get into hetal.shah's account?
  2. What did they download, and whose files were they?
  3. Anything else on portal01 that shouldn't be there.

Normal jobs (from the office run book)
  - 01:00 every night: our backup server 10.20.0.5 downloads the portal's export in 5 parts
    (/internal/backup/export). This is the firm's own backup.
  - Nilesh signs in to portal01 over SSH with a key, as deploy, from the office (10.20.0.12),
    and his health check calls /health.
  - The portal gets scanned by bots looking for WordPress and leaked files most nights.

Staff notes
  - Our articleship trainee Aman finished in June 2026. His account article.trainee
    should have been removed.

Files on this bench:
  access.log   the portal's web server log, 25 Nov (one line per request)
  portal.log   the portal's own log: sign-ins, uploads and downloads with the user name
  auth.log     SSH sign-ins to portal01, 25 Nov
