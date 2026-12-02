CHAMPAK FOODS, KOCHI - IT SECURITY TICKET SEC-2611-14
Opened: Tue 24 Nov 2026 10:05 IST by Sunil George (IT)

At 09:45 IST the proxy flagged acc-pc03 (Anita Thomas, accounts payable)
talking to an address on the CERT-In feed. Anita says she opened a
"remittance advice" from a supplier's email and nothing happened.
IT left the PC switched on, took a memory image at 10:30 IST, then pulled
the network cable. The PC is still powered on, on the bench.

Memory image: acc-pc03-20261124-1030.raw (16 GB, kept in the evidence locker).
memory/acc-pc03.json on this bench holds what the analysis tool can read from it.
All times in the image are UTC (India is UTC+5:30).

Things you should know:
  - Every PC runs the Coldstore backup agent (BackupAgent.exe, service
    ColdstoreAgent). It talks to the backup server bk01, 10.40.0.20, on 8443.
  - Mail is a cloud service at 203.0.113.25.
  - intel.json is the team's copy of the threat feed and the asset list.

Files on this bench:
  memory/acc-pc03.json   the memory image, as Memory forensics reads it
  intel.json             threat feed entries and known-good addresses
