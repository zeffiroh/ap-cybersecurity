## 9. File and notify

File CERT-In for incident A now. Then write the notification order for both incidents. MedKart is the data fiduciary for both, so the notices are its duty. Each incident's clocks start when it was noticed.

```tool certin
{"file": "certin-medkart.json", "form": {"name": "Rupa Das", "role": "IT and security lead", "email": "security@medkart.example", "phone": "+91 33 4000 5500", "org": "Nilachal MedKart Pvt Ltd", "sector": "Health and e-commerce (online pharmacy)", "occurred": "2027-12-08 03:02", "detected": "2027-12-08 05:18", "type": "Data breach", "systems": "Cloud account medkart-prod: bucket rx-uploads (prescription archives) and database orders-db (addresses); the MedKart Android app 4.2, which carried the key.", "symptoms": "A cloud key built into app 4.2 (app-uploads, MKA7Q2ZC4R8VNX31) was used from 198.51.100.140 between 03:02 and 03:31 UTC to download the October and November prescription archives (about 2.1 GB) and read 3,465 address rows. Reading payments and creating a new key were refused. A separate insider incident on wms-app01 is being reported on its own.", "indicators": "198.51.100.140; user agent stratus-cli/2.13; key MKA7Q2ZC4R8VNX31.", "actions": "Key revoked and 198.51.100.140 blocked; app-uploads cut to uploads only; app 4.3 being built without the key; audit trail preserved.", "personal": "yes", "filed": "2027-12-08 08:30"}, "n": 0, "blank": ["form"]}
```

| # | Incident | Who | Due (UTC) | Owner |
|---|---|---|---|---|
| 1 | A | CERT-In | 8 Dec 11:18 | IT and security lead |
| 2 | B | CERT-In, its own report | 8 Dec 12:40 | IT and security lead |
| 3 | A and B | Data Protection Board, first notice for each | Without delay | DPO |
| 4 | A and B | Each person affected (8,976; one letter for the 2,520 in both) | Without delay | DPO with customer care |
| 5 | B | Police complaint about the insider | Legal decides today | Legal |
| 6 | A | Data Protection Board, detailed report | 11 Dec 05:18 | DPO |
| 7 | B | Data Protection Board, detailed report | 11 Dec 06:40 | DPO |

?> By what time (UTC, HH:MM) is incident B's CERT-In report due? :: 12:40

?> On which date is incident A's detailed report to the Data Protection Board due? (YYYY-MM-DD) :: 2027-12-11

?> How many CERT-In reports do you file? :: 2
