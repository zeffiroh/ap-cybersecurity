HORNBILL CREDIT, HYDERABAD - SECURITY TICKET HC-SEC-1125-04
Opened: Wed 25 Nov 2026 16:10 IST by Farhan Ali (security engineer, team of one)

Hornbill Credit is a fintech start-up in HITEC City with 26 staff. Customers apply for
small loans and repay by UPI through our Android app, which talks to our loan API.

Our network (10.40.0.0/16, all inside $HOME_NET)
  10.40.1.10   loan API (port 8080). The load balancer passes the customer's own
               address through, so outside customers appear with their real address.
  10.40.0.20   BI server: the finance team's reports pull from the loan API.
  10.40.2.x    staff laptops (10.40.2.14 Kavya, 10.40.2.22 Ravi, 10.40.2.31 Sana)

Normal outside services
  patch.deskagent.example          198.51.100.30   DeskAgent, our IT agent. It checks for
                                                   updates at /agent/update.php.
  storage.hornbill-cloud.example   198.51.100.45   our only approved cloud storage
  Staff must not use public file-sharing sites.

What we know
  1. A partner bank's SOC warned us today: a loan-sector malware calls home over plain
     HTTP to cdn-statsync.example (203.0.113.150) about once a minute. Its path looks
     like a normal updater: /cdn/update.php.
  2. Sana's laptop has been slow since she opened a "loan agreement" attachment on Monday.
  3. The loan API logged several "500 Internal Server Error" this afternoon.

The capture office-mirror.pcap is 5 minutes of web and TLS traffic from the switch
mirror at 15:00. Please write IDS rules that alert on the bad traffic and stay quiet on
our normal traffic, so we can put them on the sensor. Two things in the capture look
bad but aren't: check them before you write a rule.
  a. DeskAgent also fetches update.php.
  b. The BI server's report requests have "union" in the address
     (credit_union_id is the name of a column: the co-operative credit union that
     sent us the customer, for the partners' monthly commission report).

Files on this bench:
  office-mirror.pcap   the capture (the IDS rules program runs rules over it)
