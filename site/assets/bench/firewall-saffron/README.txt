SAFFRON MART, AHMEDABAD - CHANGE REQUEST CR-1125-02
Raised Wed 25 Nov 2026 by Hetal Shah (store manager)

Our card-payment provider wants proof before renewal that the tills are kept
apart from everything else (their security rules, like PCI DSS, say the
card network must be segmented). The firewall still has the shop-fitting
vendor's rules from 2024 (firewall-rules.txt). conn.csv is one morning of
connections the firewall saw.

Our networks:
  tills    10.20.10.0/24   the 4 billing counters (till01 = .11, till02 = .12)
  office   10.20.20.0/24   accounts and the manager's PC
  servers  10.20.30.0/24   store01 (.5): stock and billing database
                           (PostgreSQL, port 5432) and file shares (445)
  cctv     10.20.40.0/24   CCTV recorder (.10)
  guest    10.20.50.0/24   free customer Wi-Fi

What each network really needs:
  - tills: the database on store01 (tcp 5432) and the card-payment gateway,
    198.51.100.20, on tcp 443. Nothing else on the internet.
  - office: the database and file shares on store01 (5432, 445), and the
    web (80, 443).
  - servers: store01 sends its nightly backup and gets updates over tcp 443,
    and sets its clock from the time server 192.0.2.123 (NTP, udp 123).
    Don't break the clock: logs and payments need the right time.
  - guest: the web only (tcp 80 and 443) and DNS (udp 53). Never the tills,
    the office, the servers or the cameras.
  - cctv: watched only on the screen in the manager's office. Nobody needs
    to reach the recorder from the internet.

Two odd things IT noticed this morning:
  - till02 keeps calling 203.0.113.66 on port 4444, every 5 minutes.
  - the CCTV recorder's web page has had visitors from outside.
