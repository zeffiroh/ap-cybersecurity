KADAMB HOSPITAL, BHOPAL - NIGHT SHIFT HANDOVER TO THE MORNING ANALYST
Wed 25 Nov 2026 07:00 IST

Kadamb Hospital: 60 beds, OPD, a radiology department and a lab. Our IT team
is three people in the day; the alert queue at night is watched by the duty
analyst (you, from 07:00).

The night queue (alerts-night.json) has 7 alerts nobody has triaged. Give each
one a disposition, write one line of why, and escalate what the incident lead
(Dr Arvind Joshi, CMIO, and Seema from IT) must act on before the 09:00 OPD.

Systems in the alerts:
  vpn01       the VPN for staff and vendors working from outside
  his01       hospital information system: admissions, billing, records
  pacs01      X-ray, CT and MRI images (10.20.5.10)
  mail        staff email in the cloud
  nurse-pc03  nurses' station PC, ward 3

Dispositions in the Alert queue:
  True positive: escalate   real, and someone must act now
  True positive: handled    real, already dealt with, nothing more to do
  Benign: expected activity the rule was right, but it is a known, approved job
  False positive            the rule fired wrongly; the thing it claims isn't true
  Needs more information    you can't decide yet; say what you need

Files on this bench:
  alerts-night.json  the queue (open it in the Alert queue)
  runbook.txt        known jobs and notices from IT
  vendors.txt        vendor remote access register
  travel.csv         staff travel register
