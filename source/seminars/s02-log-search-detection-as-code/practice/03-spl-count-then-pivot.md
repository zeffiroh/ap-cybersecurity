## 3. SPL: count, then pivot

In the walkthrough one address made almost every failure. Count by address here and look at the biggest number: that is the first surprise. Credential stuffing uses lists of leaked email and password pairs, spread over many addresses, a few tries each. So count **accounts**, not attempts, and look at the reason.

- [ ] Failures by address: what is the highest count?
- [ ] Failures by reason, with the number of different accounts in each
- [ ] Find the one success from a stuffing address, then that account's normal address
- [ ] Find what the portal recorded that session changing

```tool siem
{"q": "process=buyerauth action=failure | stats count by src_ip | sort - count", "n": 21, "files": ["auth.log"], "blank": ["q"]}
```

```tool siem
{"q": "process=buyerauth action=failure | stats dc(user) as accounts count by reason", "n": 2, "files": ["auth.log"], "blank": ["q"]}
```

```tool siem
{"q": "process=buyerauth user=procurement@hanse-gewuerz.example | table _time src_ip action", "n": 2, "files": ["auth.log"], "blank": ["q"]}
```

```tool siem
{"q": "process=buyerapp | table _time action order old_port new_port new src_ip", "n": 2, "files": ["auth.log"], "blank": ["q"]}
```

?> What is the most failed sign-ins any one address made? :: 4

?> Which buyer account was taken over? (the email) :: procurement@hanse-gewuerz.example

?> From which address does that buyer normally sign in? :: 192.0.2.140

?> To which port code was order PO-HG-2611 redirected? :: AEJEA
