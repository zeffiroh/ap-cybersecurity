## 3. Which names did each address try?

203.0.113.14 only ever tried `root`, which does not accept passwords on web02: background noise. 198.51.100.200 did something
different. `grep -o 'for [a-z ]*from'` keeps the user name part, and `sed 's/invalid user //'` removes the words "invalid user",
so real and made-up names line up.

- [ ] List the names 198.51.100.200 tried, counted

?> How many different user names did 198.51.100.200 try? :: 7

?> Which real account on web02 did it try three times? :: deploy
