# Lecture script: Who got in overnight?

Free tutorial · about 25 minutes of lab work · about 4 minutes of narration

This is what `python tools/teach.py demo t-who-got-in-overnight` plays and captions, word for word, and what the voice studio
(`python tools/teach.py voice t-who-got-in-overnight`) shows you to read. Edit the words in seminar.json, then run
`python tools/teach.py script t-who-got-in-overnight` to refresh this file.

## Opening

Hello, and welcome. Tonight's question is a classic one: who got in overnight? You'll use three small Linux commands, grep, sort and uniq, to find a password-guessing attack in a server's login log, and then follow the attacker to what they left behind.

## 1. The setting

The setting. Tamarind Health, a clinic chain. The night of the fifth to the sixth of November 2026. All times are UTC, and India is five and a half hours ahead. The server is appt01, the appointments server, and its SSH port, 22, is open to the internet. The evidence is in the case folder.

On screen: the step text.

## 2. Linux: who was knocking

auth.log records every SSH login, good or bad. The plan has three parts. First, count the failures with grep minus c. Second, count them by source address. grep minus o keeps only the from-address part of each line, sort puts the same addresses together, uniq minus c counts each one, and sort minus r n ranks them, biggest first. Third, the same trick for the user names it tried. Watch the Linux cell run.

*After it runs:*

Fifty failed passwords in total. And the ranking shows one address, 198.51.100.23, made forty-six of them. One address, dozens of guesses in a short time: that's a brute force. The last list shows the user names it tried: root, and names that don't exist here, like admin, test, ubnt, postgres and oracle, marked invalid user. And one name that does exist, vendor, tried sixteen times. Attackers try lists of usual names, and they only need one real account with a weak password. So the three answers are fifty failures, 198.51.100.23, and forty-six attempts.

On screen: the step text, the Linux cell.

## 3. Linux: the login and what came next

A brute force only matters if it worked. So now find the Accepted line. Then read everything that account did afterwards. sudo lines show each command run as root. Then check the two places an attacker hides to come back later: a scheduled job, called cron, and a running process. The cell prints the accepted logins, the sudo commands, the script the attacker downloaded, the crontab and the process list.

*After it runs:*

Two Accepted lines. One is deploy, logging in with a key from the IT admin PC, at 00:40, just as it should. That's normal. The other is the account vendor, from 198.51.100.23, with a password, at 01:19:44. That's our attacker. The sudo lines show vendor using wget to download a script into the tmp folder, then running it as root. Now read the recovered script, m.sh. It uses curl to download a program, and saves it in a system folder as .sysmon-agent. The dot at the start hides it from a normal listing. Then it adds a cron line that runs it every ten minutes. The crontab confirms it: the backup job is old and normal, the .sysmon-agent line is new. The process list shows .sysmon-agent running since 01:21. That's persistence: even if you reset the password, the program keeps coming back. And look at the last sudo line: smbclient, connecting to a file share called Scans on another machine. The attacker was already looking further into the network. So the answers are vendor, the full path of that program, which the cell prints, and 01:19:44.

On screen: the step text, the Linux cell.

## 4. Where next

That was one step from Seminar 1, Reading evidence: packets, Linux, Windows and network sensors. The full seminar has a longer video, every step at three levels, walkthrough, practice and solo, a graded hand-in that I mark myself, and a certificate at the end. The links are on your screen. If you want to try the Hacker Room, the analyst desktop where all these programs live together, the free trial is linked there too.

On screen: the step text.

## Wrap-up

To recap. Count the failures, rank them by address, then find the success. After a success, always read what the account did next, and check cron and the process list for anything that comes back. Three small commands told the whole story. Thank you for watching.

## YouTube chapters (estimate; `python tools/teach.py demo t-who-got-in-overnight` writes the exact ones)

```
0:00 Opening
0:28 1. The setting
0:50 2. Linux: who was knocking
2:01 3. Linux: the login and what came next
3:47 4. Where next
4:17 Wrap-up
```
