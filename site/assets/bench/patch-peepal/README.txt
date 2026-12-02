PEEPAL EYE CLINIC, KOCHI - PATCH PLANNING, WEEK OF 23 NOV 2026
From: Anil Varghese (IT, part-time)  To: the security engineer (you)

Our scanner and two vendor notices gave us seven findings (vulns.csv). I can
do one emergency change tonight and the rest over the week. Tell me the order.

What I know that the scanner doesn't:
  - vpn01 is how the doctors read scans from home. It is on the internet.
  - appt-web is our appointment site. It is on the internet.
  - emr01 holds every patient record. It is inside, but every clinic PC can
    reach it.
  - oct-pc runs the OCT scanner. It has NO network cable and no Wi-Fi: the
    vendor forbids it. Scans leave it on the vendor's encrypted USB drive.
  - fundus-cam: the scanner scored this one as if it could be attacked over
    the network. Read the vendor's notice below.

VENDOR NOTICE VN-0918 (fundus camera, firmware 4.1)
  "An attacker with physical access to the service USB port on the back of
   the camera can run code by inserting a crafted USB stick. No network
   access, no sign-in and no user action are needed. Confidentiality,
   integrity and availability impact: high. The network interface is not
   affected. Fixed in firmware 4.2, installed by our engineer at the next
   service visit."

Our camera sits in Exam room 2, which is locked when no doctor is in it.

File on this bench:
  vulns.csv   the seven findings with their CVSS 3.1 vectors
