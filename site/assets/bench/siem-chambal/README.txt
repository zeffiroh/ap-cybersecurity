CHAMBAL TOPPERS ACADEMY, KOTA
IT ticket IT-1187: weekend log review for the test-series portal
Raised by: Manish Verma (IT in-charge), Monday 23 November 2026

What we have
The test-series portal (portal.chambaltoppers.example) runs on one Linux server, kta-portal01.
Students sign in with their roll number (KT24....) and a password.
Three logs from Saturday 21 November are attached:
  portal-app.jsonl   the portal's own sign-in log (one line per login, result success or fail)
  portal-access.log  the web server's access log
  portal-auth.log    the server's SSH and sudo log

All three logs are in UTC. India is UTC+5:30, so 03:30 UTC is 09:00 in Kota.

Why we are asking
On Sunday a parent rang the front desk: her son (roll KT240311) says he did not sign in on Saturday
night, but the portal shows a sign-in from his account. Please look at the whole day, not just his account.

Normal things that happen on the portal (from the IT run book)
1. Load test before every mock test. On Saturday at 07:00 IST (01:30 UTC) IT ran a load test from
   the IT laptop 10.20.0.5 with 50 test accounts (LT001 to LT050). It sends a lot of requests in a
   few minutes. Change ticket CHG-2611, approved by the director.
2. Mock test MT-14 started at 09:00 IST (03:30 UTC). All 120 classroom tablets at the Kota main
   centre reach the internet through one router, so every one of them shows the same public
   address, 192.0.2.10. A few students always mistype their password at the start.
3. Nightly backup. Every night at 02:00 IST (20:30 UTC) the backup box nas01 (10.20.0.8) signs in
   to kta-portal01 over SSH as the account "backup" with an SSH key (no password) and copies
   /var/www/portal/ to itself with rsync, using sudo. It is the only automatic SSH login.
4. Manish signs in over SSH from his desk PC 10.20.0.21 with a key when he needs to.

Things that should never happen
- The results export page (/api/results/export) is for teachers. A student account should not be
  able to download the whole batch's results.
- The "deploy" account is only used by the website company to copy new versions of the portal.
  They sign in with an SSH key from their office during working hours, never with a password.
- /var/www/portal/uploads/idproofs holds the Aadhaar and school ID scans students upload at admission.
