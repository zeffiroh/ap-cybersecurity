Sahyadri Credit Society, Pune: a small savings and loans co-operative with four branches.
Friday 20 November 2026. All times are UTC (India is UTC+5:30, so 09:12 UTC is 14:42 IST).

mgr-pc01.sahyadri.lan   the branch manager's PC in Kothrud. Remote Desktop (port 3389) was opened to the internet last month
                        "for the IT vendor", and never closed.
vandana.k               Vandana Kulkarni, branch manager, the PC's normal user
itadmin                 the IT vendor's local admin account on this PC

At 15:05 IST Vandana found she could not open the core banking client and saw a new user on the sign-in screen.
The PC sends every Security event to the society's log server as it happens. IT exported mgr-pc01's events from the log
server, so what was on the PC itself does not matter.

What you have:
  eventlogs/Security.jsonl   Windows Security log from mgr-pc01, 20 Nov (one event per line)

Event IDs you will meet: 4624 logon, 4625 failed logon, 4688 new process, 4720 user created, 4732 added to a group,
4698 scheduled task created, 1102 audit log cleared. Logon type 2 = at the keyboard, 5 = a service, 10 = Remote Desktop.
