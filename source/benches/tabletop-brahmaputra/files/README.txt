BRAHMAPUTRA BUS LINES, GUWAHATI
Intercity buses across Assam and Meghalaya: 120 buses, depots at Paltan Bazaar
and Adabari, head office in Ulubari.

Tabletop exercise pack for the crisis team, Thursday 26 November 2026

Who plays:
  Incident lead        runs the exercise and makes the calls
  Managing Director    Rupjyoti Baruah: money, the press, signs any ransom decision
  IT lead              Dipankar Kalita: the office network, BOOK-SRV01 and NAS01
  Operations manager   Moushumi Deka: the buses, depots and conductors

How it works:
  Open the Tabletop exercise. It loads tabletop-booking-ransomware.json.
  Each scene says what is happening; yellow boxes are new information.
  Every choice costs exercise time and scores points (bad choices lose points).
  After each choice, the list under the scene shows why it scored what it did.
  Start again resets the clock and the score.

Facts the team already knows:
  - Online booking runs on BOOK-SRV01 in the Ulubari office.
  - The nightly backup goes to NAS01 on the same office network.
    (An offline copy on a USB disk is made only once a month.)
  - The buses have nothing to do with the office network. Conductors use the
    printed manifest and the passenger's SMS ticket.
  - The GPS trackers on the buses belong to the tracking supplier and send their
    positions over the mobile phone network.
  - CERT-In's directions of 28 April 2022 list ransomware among the incidents that
    must be reported to CERT-In within 6 hours of noticing them.

The rule for tonight's practice: the careful choice, not the fast one.
