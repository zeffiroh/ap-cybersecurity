SAROVAR HERITAGE TRUST, UDAIPUR - IT TICKET SHT-2611-05
Opened: Thu 26 Nov 2026 08:30 IST by Kunal (trust office, looks after the website)

The trust runs the lake museum and sells museum and boat tickets on our own
booking portal. This morning the accounts login showed "last sign-in 22:21
yesterday", and our accountant had gone home at 17:00.

Our IT volunteer wants the facts pulled out of the portal's log with a regular
expression: which accounts were tried, from which addresses, and what happened
after. The same pattern will go into the log alerting later, so it has to
catch the attack and nothing else.

Normal things in this log:
  - Our uptime checker (UptimeBot) opens the admin sign-in page every 30
    minutes from 192.0.2.10 to make sure the site is up.
  - Office staff sign in from the trust office, addresses 10.40.0.x. People
    mistype their password sometimes.
  - Accounts exports the day's bookings at about 16:00 for the bank.

Log format, one event per line:
  TIME LEVEL AREA event=WHAT user=NAME ip=ADDRESS ...

Files on this bench:
  logs/portal-app.log   the booking portal's application log for 25 Nov
