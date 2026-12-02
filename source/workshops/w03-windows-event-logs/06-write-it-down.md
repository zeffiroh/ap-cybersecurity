## 6. Write it down, then where next

The timeline, each line with its time (UTC), event ID and the filter that shows it:

- [ ] 09:12 to 09:13: 14 failed Remote Desktop logons (4625, type 10) from 203.0.113.88 against 7 account names
- [ ] 09:13:02: itadmin logged in from 203.0.113.88 (4624)
- [ ] 09:14:31 and 09:14:52: helpdesk$ created and added to Administrators (4688, 4720, 4732)
- [ ] 09:16:05: scheduled task "OneDrive Sync Helper" runs C:\ProgramData\odsync.exe as SYSTEM at logon (4688, 4698)
- [ ] 09:17:40: audit log cleared (1102)
- [ ] Next step and owner: disconnect mgr-pc01, disable itadmin and helpdesk$, delete the task after copying odsync.exe for
      analysis, close port 3389 to the internet, report to the incident lead (a co-operative bank: check the RBI and CERT-In
      reporting clocks)

**Seminar 1: Reading evidence** reads Windows logs side by side with packets and Linux logs. **Seminar 5: Incident response**
follows an attack like this across many machines.

- [See Seminar 1]({{site}}seminars.html?id=2)
- [All job paths]({{site}}careers.html)
