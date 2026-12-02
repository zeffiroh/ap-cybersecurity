## 6. Write it down, then where next

Five lines for the incident lead, each with its time (capture time + 05:40:00 UTC) and the filter that shows it:

- [ ] +3 s: 10.40.0.23 looked up auction-neelgiri.example, a look-alike of our domain, answer 203.0.113.50 (`dns and ip.src==10.40.0.23`)
- [ ] +8 s: it downloaded Week47_Catalogue.xls.exe over plain HTTP (`http.request.uri contains ".exe"`)
- [ ] +14 s: it looked up cdn-teaprice.example (198.51.100.140)
- [ ] +15 s to +255 s: 5 TLS connections exactly 60 s apart to that name: a beacon (SNI filter)
- [ ] Next step and owner: take the laptop off the network (do not switch it off), block both domains and both addresses at
      the firewall and DNS, find every other host that looked up either name

Packets are one of four angles. **Seminar 1: Reading evidence** reads the same kind of story in packets, Linux logs, Windows logs
and sensor logs, and ends in a host triage note.

- [See the seminar]({{site}}seminars.html?id=2)
- [All job paths]({{site}}careers.html)
