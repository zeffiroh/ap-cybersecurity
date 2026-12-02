VEMBANAD SPICE MILLS, KOCHI
Pepper, cardamom and turmeric: cleaning, grinding and packing at Kakkanad,
exports through Kochi port. 140 staff, 60 distributors across India.

Change ticket CHG-231, Thursday 26 November 2026

From: Jijo Varghese (IT)
To:   the analyst on the bench

orders01 is the Ubuntu server behind orders.vembanad-spice.example, where our
distributors place orders and upload their purchase orders. Our export buyer's
security questionnaire asks for a hardening audit of it before 1 December.
I copied four configuration files from the server into config\.

What you should know about orders01:
  - It is only a web server now. Until 2024 it was also the office's internet
    gateway; the new firewall took that job over in January 2025.
  - Staff sign in over SSH with keys. Every one of the 4 people in the sshusers
    group has a key on file. Nobody needs a password over SSH.
  - Root sign-in over SSH was turned off in CHG-204 in March 2026.
  - Distributors upload scanned purchase orders as PDF files, up to 15 MB each.
    Uploads are stored as files only; nothing in /uploads/ is ever run.
  - The buyer's questionnaire says: TLS 1.2 or newer only.

Please fix what fails in the files here, audit again until everything passes,
and I'll copy the fixed files back to the server tonight.
