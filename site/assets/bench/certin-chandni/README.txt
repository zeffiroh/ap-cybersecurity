CHANDNI HANDLOOMS PVT LTD, VARANASI - INCIDENT TICKET CH-1125-01
Opened: Wed 25 Nov 2026 09:52 IST by Imran Qureshi (web developer, also IT)

We sell Banarasi sarees online at shop.chandnihandlooms.example. The shop
runs on one rented cloud server, shop01 (Ubuntu 24.04, nginx, PHP, MariaDB),
hosted in Mumbai. About 2,400 customers have an account with us.

This morning the web firewall's alert (alerts.txt) showed SQL injection on
the product page overnight. I checked: the customers table was read out in
full. The access log (access.log) shows the same address then signing in to
our admin panel and downloading the orders file.

The director, Meera Agrawal, says we must report this to CERT-In. We are a
private limited company, so the CERT-In Directions of 28 April 2022 apply to
us as a body corporate. I am filing the report: our details below.

Reporter:   Imran Qureshi, web developer and IT
Email:      it@chandnihandlooms.example
Phone:      +91 542 2000 417
Org:        Chandni Handlooms Pvt Ltd, Varanasi

What we have done so far (by 10:40 IST):
  - blocked 198.51.100.77 on the server's firewall
  - put the web firewall in BLOCK mode and fixed /product?id= to use a
    prepared statement (no more SQL from the address bar)
  - reset every admin panel password (they were stored as plain MD5)
  - kept a copy of all logs from 24 Nov onwards

Things that are NOT this incident:
  - the CPU alert on 24 Nov at 22:10 IST was our nightly backup (22:00 job).

Times: the form asks for UTC. Varanasi is on IST, which is UTC+5:30.
