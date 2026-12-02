FrostLine Cold Chain Pvt Ltd, Butibori MIDC, Nagpur. Refrigerated trucks and cold stores for dairy and vaccine
makers in Vidarbha. Tuesday 17 to Wednesday 18 November 2026. All times are UTC (India is UTC+5:30).

vpngw01      10.60.0.1    SSL VPN appliance, firmware 9.2.1. Vendor advisory LAB-2026-0412 (published 10 Nov) says
                          9.2.1 lets an outsider take over a signed-in user's VPN session. Fixed in 9.2.3, booked
                          for the change window on Saturday 21 Nov.
disp-ws07    10.60.2.27   Windows 11, dispatch planning PC in the control room (day shift, normally p.bhoyar)
fs01         10.60.1.15   Windows Server 2022, file server: D:\Shares\Consignees, D:\Shares\Fleet, D:\Shares\Finance
nas02        10.60.1.40   backup NAS on the office network
dc01         10.60.1.10   domain controller (VFL)
VPN pool     10.60.9.0/24
svc-filecopy is the account the nightly Fleet copy job runs as. It is a local administrator on fs01.

Wed 18 Nov 22:55  Control room: "RoutePlan can't open the consignee list, every folder has README-FROST.txt"
Wed 18 Nov 23:10  Incident team called. 23:28 IT cut the VPN session. 23:40 fs01 and disp-ws07 isolated.
Wed 18 Nov 23:50  Memory image of disp-ws07 taken. 00:20 Thursday its disk was imaged.

What you have:
  vpn.log, firewall.log, ops_note.txt, backups.txt, share_listing.txt
  eventlogs/disp-ws07-Security.jsonl, eventlogs/disp-ws07-Sysmon.jsonl, eventlogs/fs01-Security.jsonl, eventlogs/fs01-System.jsonl
  process.csv                          EDR process export from both machines, Tuesday and Wednesday
  captured/volatility-disp-ws07.txt    Volatility 3 run on the disp-ws07 memory image
  captured/hayabusa-fs01.csv           Hayabusa run on fs01's event logs
  captured/velociraptor-fs01-services.csv   Velociraptor service listing from fs01
  disk/disp-ws07.json                  disk image of disp-ws07 (open it in Disk forensics)
  suspect/README-FROST.txt, suspect/lk.strings.txt, suspect/bkagent.conf.txt
  tabletop-frostline-double-extortion.json   the decisions you'll face next
