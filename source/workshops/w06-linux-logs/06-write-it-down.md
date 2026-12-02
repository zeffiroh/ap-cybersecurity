## 6. Write it down, then where next

Five lines, each with its time (UTC) and the command that shows it:

- [ ] 01:01 to 01:03: 203.0.113.14 tried root 9 times (noise: root cannot log in with a password here)
- [ ] 01:03 to 01:06: 198.51.100.200 tried 7 names, 9 failures, including the real account deploy
- [ ] 01:09:40: deploy logged in from 198.51.100.200 with a password
- [ ] 01:10: as root it listed cron jobs, downloaded /var/tmp/.k from 198.51.100.200 with wget and made it executable
- [ ] Next step and owner: take web02 off the internet (keep it running for evidence), turn off password logins for SSH,
      rotate deploy's key, block 198.51.100.200, tell the incident lead

**Seminar 1: Reading evidence** reads a Linux box like this side by side with packets and Windows logs.

- [See the seminar]({{site}}seminars.html?id=2)
- [All job paths]({{site}}careers.html)
