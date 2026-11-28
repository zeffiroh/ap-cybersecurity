Godavari Freight, Rajahmundry: a road freight company with three depots on the Godavari delta.
Tuesday 24 November 2026. All times are UTC (India is UTC+5:30).

ws-07.godavari.lan     Farhan Ali, bookings
ws-12.godavari.lan     Meera Shah, office manager
it-01.godavari.lan     the IT server. svc.deploy is the service account the IT team's deployment tool (runner.exe) uses
                       to install software and run inventory.ps1 every night.

On Tuesday morning ws-07 started talking to an address abroad. The SOC found what happened by hand. Your job: write Sigma rules
so the next time it happens, the SIEM finds it without anyone looking, and make sure the IT team's own work does not set them off.

What you have:
  eventlogs/Security.jsonl   process creation events (4688) from the three machines, 24 Nov (one event per line)
