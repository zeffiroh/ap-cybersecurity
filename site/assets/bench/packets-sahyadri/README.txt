SAHYADRI NAGARI SAHAKARI BANK LTD. - IT TICKET IT-2026-1183
Head office, Rajarampuri, Kolhapur. Opened by: Sunil Patil (IT officer), Thursday 26 November 2026, 17:52

What happened
  The core banking service provider (Sahakar ASP) phoned at 17:35: its firewall saw one of our
  teller PCs reach an address it does not know. I mirrored the head office core switch to my
  laptop for 10 minutes from 17:40 and saved it as capture.pcap. Please look at it before the
  branch closes the day's cash at 18:30.

Our network (head office, 10.72.0.0/16)
  10.72.0.1    KOP-HO-RTR    branch router, also our NTP time source
  10.72.0.2    HO-DNS01      DNS server for every PC
  10.72.1.10   IT-PC01       Sunil's PC (IT)
  10.72.2.31   TELLER-03     teller counter 3 (Meena)
  10.72.2.32   TELLER-04     teller counter 4 (Rahul)
  10.72.2.33   CASH-01       cash officer

Outside addresses we expect
  198.51.100.20    cbs.sahakar-asp.example    our core banking system, run by Sahakar ASP for
                                              eleven co-operative banks. Every teller and cash PC
                                              keeps a TLS session to it all day. It is our busiest
                                              connection by far.
  198.51.100.45    updates.kavach-av.example  KavachAV antivirus. Each PC fetches /defs/daily.cvd
                                              over plain HTTP once a day, between 17:45 and 17:50.
                                              The file is signed; the agent checks the signature.
  198.51.100.123   time server                the router's NTP source.

Bank policy (IT security policy v4, section 7)
  - Routers and switches are managed over SSH only. Telnet was switched off on every device in
    March 2026, after the IS audit.
  - No PC may talk to the internet except the core banking system and the antivirus updates.

Nothing else is planned on the network today.
