## 6. Network sensor: who talked to whom

This time Zeek gives you two logs: conn.log (one line per connection) and dns.log (one line per DNS question, with the name, the record type in `qtype_name` and the answer). Read the `#fields` line of each before you pick a column.

- [ ] List every pair in conn.log: from, to, port, service, with a count
- [ ] Which pair looks harmless in conn.log but not in dns.log?
- [ ] Which internal machine did mcs01 connect to on port 3389 (Remote Desktop), and how often?
- [ ] Compare the bytes of the SSH session from 198.51.100.61 with the bytes of the long RDP connection. What does that tell you about where the RDP really came from?

?> How many TXT queries did mcs01 make in dns.log? :: 30

?> Which internal address did mcs01 connect to on port 3389? :: 10.40.2.21

?> How many connections did mcs01 open to it on that port? :: 3

?> How many bytes did the SSH session from 198.51.100.61 send back to it? (resp_bytes, a number) :: 3612908
