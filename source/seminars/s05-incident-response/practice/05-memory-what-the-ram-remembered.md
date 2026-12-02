## 5. Memory: what the RAM remembered

The team imaged disp-ws07's memory at 23:50 on Wednesday. Tuesday's programs had long finished, so memory only shows Wednesday's visit. Read what is still running, its command line, its connection and the Run key Volatility printed.

- [ ] Which attacker programs are still running, and in which session?
- [ ] Which account did rx.exe use, against which server, to install what?
- [ ] What would start again at the next boot?

?> Which local port did rx.exe use for its connection to fs01? :: 51877

?> Which account did rx.exe use on fs01? (user name, without the domain) :: svc-filecopy

?> In which RDP session number was the attacker? :: 4

?> What is the name of the Run value that starts the copy program at boot? :: VBK Agent
