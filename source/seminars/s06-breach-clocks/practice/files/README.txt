EXERCISE. Sagarmala Insurance Brokers Pvt Ltd, Mumbai. Saturday 20 November 2027. The portal logs and the mailbox use IST (UTC+5:30).
Every clock in your answers runs in UTC.

This is a rehearsal set after the Digital Personal Data Protection Rules' breach duties start on 13 May 2027.
Check the current text of every rule before a real incident; this exercise follows the tool's summary and the compliance note below.

Sagarmala is an insurance broker registered with IRDAI. Its portal "PolicyDesk" lets people buy health and life cover from
several insurers. To get a health quote, the proposer uploads a signed health declaration (medical history, height and weight,
smoker or not) for themselves and their family. Some policyholders live abroad and buy cover for parents in India.
One client, Kestrel Row Consulting Ltd, is a UK company that buys group health cover through Sagarmala for staff it sends to India;
those staff are UK residents.

Systems:  policydesk.sagarmala.example   the portal's API (/v3/...), on servers in Mumbai
People:   CISO Farhan Merchant  ·  DPO Leela Iyengar  ·  CEO  ·  Board (meets on call)  ·  Head of compliance Sunil Rege (IRDAI)
          On call tonight: Neha Kulkarni (platform engineer)

Compliance note (from Sagarmala's incident manual, last checked by Legal):
  - IRDAI: report a cyber incident in the IRDAI format within 6 hours of noticing it, owned by the Head of compliance.
  - Insurer partners: our contracts with the insurers ask for written notice within 24 hours of noticing, owned by the CEO's office.
  - UK residents: if their data is involved, Kestrel Row's staff bring in UK GDPR (the regulator is the ICO, 72 hours).

What you have:
  security_inbox.txt            the security mailbox: the email that started this, and the on-call note
  portal_access.log             the portal API's access log for the evening (nginx format, times in IST)
  exposed_documents.csv         every document the portal sent to the suspect address, from the document store's own log
  certin-sagarmala.json         the CERT-In filing exercise (the tool reads it)
  tabletop-sagarmala-clocks.json  the decisions you'll face
