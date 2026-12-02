## 9. Write it down, then where next

A hunt nobody can repeat did not happen. Write five lines in your notes, each with its time (UTC) and the search that shows it:

- [ ] 02:10 to 02:16: 198.51.100.77 sprayed 9 user names, 13 failures (search from step 4)
- [ ] 02:17:05: it logged in as sync with a password; sync normally uses a key from 10.60.0.15 (step 5)
- [ ] 02:18 to 02:19: as root it packed /srv/dealers and uploaded it with curl to 198.51.100.77 (step 6)
- [ ] 02:24: it exported dealers.csv and price-list-2027.xlsx from the portal as sync (step 7)
- [ ] Next step and owner: disable sync's password login, rotate its key, block 198.51.100.77, tell the incident lead

That was one program. **Seminar 2: Log search and detection as code** turns hunts like this into rules that run by themselves.

- [See the seminar]({{site}}seminars.html?id=3)
- [All job paths]({{site}}careers.html)
