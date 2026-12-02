EXERCISE set in December 2027. Nilachal MedKart Pvt Ltd, Kolkata: an online pharmacy. Wednesday 8 December 2027, times UTC.

MedKart sells medicines through its app and delivers from a warehouse in Kolkata. Customers upload a photo of their
prescription for medicines that need one. MedKart decides why and how this data is used: it is the data fiduciary.
Prescriptions show what a person is being treated for; treat them as health data.

vpn01       remote access VPN (MFA required for staff)        VPN pool 10.70.9.0/24    office egress 203.0.113.90
wms-app01   10.70.1.30  Windows Server, the warehouse management system (WMS); its database is 10.70.1.50
cloud       account medkart-prod: bucket rx-uploads (prescription photos, monthly archives), database orders-db
app         MedKart for Android, version 4.2 released 2 December 2027

What you have: vpn.log, identity/users.csv, zeek/conn.log, zeek/ssl.log, captured/medkart-4.2-strings.txt,
eventlogs/wms-app01-Security.jsonl, cloud/policies.json, cloud/audit.json, cloud/alerts.txt, scope/people.csv,
certin-medkart.json

The night looks like one incident. Work out whether it is.
