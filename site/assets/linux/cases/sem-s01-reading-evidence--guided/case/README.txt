Godhuli Milk Producers' Co-operative Union, Anand (Gujarat), night of 19 to 20 November 2026.
All times in the evidence are UTC. India is UTC+5:30, so 21:00 UTC is 02:30 IST on 20 November.

mcs01        10.40.1.15   Ubuntu 22.04, the MilkLine collection server. Village collection centres (10.41.x.x, over
                          the co-op VPN) upload each shift's milk readings to it on port 443. SSH (port 22) is open to the
                          internet so the software vendor, Rangoli Softech, can support it. Password logins are switched
                          off: every account logs in with a key. Accounts: itops (co-op IT, from the IT admin PC) and
                          rsupport (Rangoli Softech, from its office at 192.0.2.44, office hours only). rsupport may use sudo.
bill-pc02    10.40.2.21   Windows 11, the billing PC in the accounts office. Holds D:\Payments, the bank files that pay
                          the member farmers every ten days. Remote Desktop (port 3389) is on for co-op IT.
10.40.0.2                 DNS server        10.40.0.12  IT admin PC (it-pc01)        10.40.0.40  backup server

What you have:
  auth.log, ps.txt, cron.txt, keys.txt     from mcs01, saved by the co-op IT team at 22:05
  recovered/r.sh                           a copy of /var/tmp/.r.sh, recovered from mcs01's disk (the file was deleted)
  capture.pcap                             the core switch mirror from 21:00 to 21:30 (the DNS server's own upstream
                                           lookups are trimmed out)
  zeek/conn.log, zeek/dns.log              the Zeek sensor's connection and DNS logs, 21:00 to 22:00
  eventlogs/Security.jsonl                 bill-pc02's Security log (process command lines are audited), exported at 22:20
  eventlogs/RemoteConnectionManager.jsonl  bill-pc02's TerminalServices-RemoteConnectionManager/Operational log, 22:20

What started this: at 21:58 the DNS server's daily-limit report flagged mcs01 for "unusual TXT lookups". Nobody has
touched mcs01 except to save the files above. The next farmer payment batch leaves bill-pc02 at 00:30 UTC (06:00 IST).
