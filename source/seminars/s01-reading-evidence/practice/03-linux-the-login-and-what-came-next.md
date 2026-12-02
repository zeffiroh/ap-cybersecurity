## 3. Linux: the login and what came next

Nobody guessed a password, yet someone was on mcs01 at night. Read every **Accepted** line and compare them: who, from where, when, and with what. keys.txt says which key each fingerprint belongs to. Then follow the sudo lines, the recovered script, the cron files and the process list.

- [ ] Which login is out of place, and what makes it so?
- [ ] Which commands ran as root after it?
- [ ] What did r.sh change? Check each change against cron.txt and ps.txt
- [ ] Why would `crontab -l` and the `ls` dates both look clean?

?> Which method did the night login use? (the word after "Accepted") :: publickey

?> From which address did that login come? :: 198.51.100.61

?> Which address used the same key earlier the same day? :: 192.0.2.44

?> Which file holds the new cron line? (full path) :: /etc/cron.d/milkline-sync

?> The script copied another file's date onto it. Which file? (name only) :: milkline-reports
