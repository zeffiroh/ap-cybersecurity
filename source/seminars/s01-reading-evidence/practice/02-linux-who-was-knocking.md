## 2. Linux: who was knocking

mcs01 is open to the internet on port 22. Start where the walkthrough started, then read what the log really says. On this server password logins are switched off, so a failed guess doesn't look like "Failed password".

- [ ] Count the failed passwords
- [ ] Find the lines that do record each attempt, and count them by source address
- [ ] Which user names were tried? Did any of these addresses ever log in?

?> How many "Failed password" lines are in auth.log? :: 0

?> Which address made the most attempts? :: 203.0.113.140

?> How many attempts did that address make? (count each connection once) :: 24

?> How many different addresses tried to log in and never got in? :: 2
