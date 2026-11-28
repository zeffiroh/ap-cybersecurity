GODAVARI FREIGHT CARRIERS, NAGPUR
IT ticket INC-2207, opened Tuesday 24 November 2026, 10:05

From: Prakash Wankhede (IT, part time)
To:   the analyst on the bench

Hello. Our dispatch server DISPATCH-SRV01 runs the route board for our 41 lorries.
This morning the board took 18 seconds to load instead of 2, and Anita in dispatch
says she saw a user called "support_tmp" in the sign-in list. We did not make it.

I exported the three event logs from the server at 10:00 (all times are IST):
  eventlogs/Security.jsonl     sign-ins, accounts, groups
  eventlogs/System.jsonl       services and Windows itself
  eventlogs/Application.jsonl  our dispatch program and the backup

What is normal on this server (please check against it):
  - Remote Desktop is open to the internet on port 3389, so Mr Deshmukh (owner)
    can see the board from home. He signs in as dispatch.admin.
  - Staff sign in over Remote Desktop from the office PCs, 192.168.10.0/24:
    anita.d from DISP-PC02, ramesh.k from DISP-PC01.
  - I reset ramesh.k's password on Monday evening at 19:32 (he forgot it).
    He rang me on Tuesday at 09:05: "the new one took me a few tries".
  - NightCopy Backup starts at 02:00 every night and signs in as svc_backup.
  - Change CHG-118, Monday 23 Nov, 16:40: I installed the GPS Tracker Agent from
    our tracking supplier. It runs from C:\Program Files\FleetTrack\ as a service.

Nobody else should be making accounts or installing services. Please tell me
what happened, and give me the one filter I can send to the police and CERT-In
that shows everything the outsider did in the Security log.
