MARIGOLD DENTAL, PUNE - IT TICKET INC-2311-014
Opened: Mon 23 Nov 2026 10:20 IST by Sanjay (part-time IT, Marigold IT Services)

Anita in accounts says Word "flashed and closed" when she opened an invoice from
Sunrise Dental Supply at about 10:00. Her PC feels slow. Reception also says the
front-desk PC fan has been loud since ten.

We have four Windows computers on the EDR agent:
  fs01        file server: X-rays (D:\xray) and the appointments database
  recep-pc01  front desk
  acct-pc03   accounts (Anita)
  doc-lt02    Dr Mehta's laptop

Known jobs that run every day (from the IT run book):
  - 02:00  VaultBackup on fs01 takes the nightly backup of D: and trims the oldest
           shadow copy so the disk doesn't fill up (service account svc.backup).
  - 09:00  our RMM agent runs inventory.ps1 on every PC to list installed software.

Clinic hours 09:00 to 20:00. fs01 must stay up while patients are booked: if it
goes offline, reception can't see appointments and the dentists can't open X-rays.

Files on this bench:
  edr-export.csv          process starts from the EDR agent (all four computers)
  sysmon-acct-pc03.jsonl  DNS, connections and files written on acct-pc03
  sysmon-recep-pc01.jsonl DNS, connections and files written on recep-pc01
