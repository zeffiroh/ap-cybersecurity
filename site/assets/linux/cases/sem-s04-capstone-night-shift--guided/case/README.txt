Sadeem Design Studio, Al Quoz, Dubai: an architecture practice of 22 people and a client of our managed SOC.
Thursday 19 November 2026. All times are UTC. Dubai is UTC+4 (20:00 UTC is 00:00 in Dubai; it is 01:30 in India).
The UAE working week runs Monday to Friday. You are on the night shift; the studio's evening runs while you are on.

The studio has no servers of its own: mail and project files are in a cloud office suite.
192.0.2.30        the studio's office internet address
203.0.113.40      the studio's VPN service (it exits in Frankfurt)
r.haddad          Rania Haddad, senior architect, leads the Marina Tower competition
it.admin          Omar Haidar, the studio's IT contractor

The queue has twelve alerts, each with a severity from the studio's alerting tool. One real intrusion is in it.

What you have:
  alerts-night.json   the twelve alerts
  signins.csv         every sign-in to mail, files and the VPN on 19 Nov
  mailaudit.jsonl     the mailbox and files audit log (inbox rules, app consents, mail read, files downloaded)
  changes.csv         approved changes and standard changes (times in UTC)
  intel.json          threat-intel indicators and the studio's allow list
