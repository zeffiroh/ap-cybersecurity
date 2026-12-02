Periyar Spice Exports Pvt Ltd, Willingdon Island, Kochi: whole pepper, cardamom and turmeric, sold to importers
in Europe, the Gulf and Asia through a buyer portal. Monday 16 November 2026.
All times are UTC (Kochi is UTC+5:30, so 02:47 UTC is 08:17 IST).

portal01                          the buyer portal, buyers.periyarspice.example, Linux. Buyers sign in with email and password.
exdoc-pc01.periyar.lan            the export documents PC, Windows 11 (Anjali Menon, shipping documents)
10.40.0.12                        Sreeja, who looks after the servers
10.40.0.20                        the deploy server
192.0.2.140 to 192.0.2.165        buyers' office addresses that the portal has seen before

At 09:30 UTC marketing emailed every buyer the Christmas lot offer (link: /offers/xmas-tgeb?utm_campaign=xmas26).
On Tuesday morning Hanse Gewuerz of Hamburg phoned: "Why is our pepper going to Jebel Ali?"

The question: did anyone get into a buyer's account, how, and what did they change?
On Monday the export documents PC also opened a bill of lading draft from an email; IT collected its Windows log.

What you have:
  auth.log                   portal01 log: SSH, sudo, CRON, buyerauth (portal sign-ins) and buyerapp (portal audit), 16 Nov
  access.log                 portal01 web server log, 16 Nov
  eventlogs/Security.jsonl   Windows Security log from exdoc-pc01, 16 Nov (one event per line)
