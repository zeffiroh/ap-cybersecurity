TAPOVAN POLYTECHNIC, NASHIK
Ticket NOC-214: automate the first response before the winter exams
Raised by: Prakash Shinde, network and security in-charge, Tuesday 24 November 2026

Why
There are two of us in IT for 1,600 students, 140 staff and 600 computers. During the winter exams
(from 7 December) nobody will be watching the alert queue all day. We want the SOAR playbook to do
the safe, obvious first steps by itself, and leave the rest for a person.

What is attached
  alerts-week48.json  Tuesday's 10 alerts, a normal day for us
  intel.json          what we know about the addresses and domains in them

What the playbook may do on its own
- Block a domain or address that intel says is malicious.
- Isolate a computer that is running an attacker's program. Only that computer.
- Disable an account an attacker has signed in to. The owner can get it back from IT with ID.
- Close low printer alerts as noise.
- Never close a high or critical alert by itself, and never block our own machines.

Things that look bad and are not
1. 10.30.0.9 is our vulnerability scanner. It scans the whole campus every Tuesday from 9:30 am
   (04:00 UTC). It always sets off "Port scan from inside the network". Change ticket CHG-031.
2. lib-scan01 is the library's scanning PC. The digitisation project scans old question papers
   and theses, then a script (account svc-scanpdf) turns about 3,000 .tif files into .pdf every
   week. That sets off "Many files renamed in a short time". Isolating it stops the project.

What worries us
- The accounts office PC (accounts-pc02) has a program we never installed.
- Our civil engineering head says his phone "kept buzzing" with sign-in approvals and he pressed
  Approve to make it stop. An attacker who gets in that way can read every email until the
  account is shut.
