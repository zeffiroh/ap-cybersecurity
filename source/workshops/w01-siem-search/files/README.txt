Bhoomi Seeds, Indore: seeds and fertiliser sold through about 400 dealers in Madhya Pradesh.
Tuesday 17 November 2026. All times are UTC (India is UTC+5:30, so 02:00 UTC is 07:30 IST).

gw01              the dealer gateway, Linux. SSH is open to the internet so dealers can upload orders.
portal01          the dealer portal (web). The API at /api/ uses the same accounts as gw01.
10.60.0.15        the stock server; it logs in to gw01 as sync every two hours with a key and runs stock-sync.
192.0.2.41        dealer.ujjain's shop broadband
192.0.2.58        dealer.dewas's shop broadband

The question: did anyone get into gw01 last night, how, and did anything leave?

What you have:
  auth.log     gw01 SSH and sudo log, 17 Nov 00:00 to 03:00 UTC
  access.log   portal01 web log, same night
