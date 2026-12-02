## 3. Walk it like an attacker

In the Attack paths tab, start from d.karthik (the phished account) and ask for paths to Domain-Admins. Write each hop and what it lets the attacker do.

```tool identity
{}
```

- [ ] Write the path hop by hop
- [ ] At which hop does the attacker first become an administrator?
- [ ] Which other account could walk the same path?
- [ ] Which single change breaks it?

?> How many steps does the path from d.karthik to Domain-Admins take? :: 3

?> Which relation lets QA-Team change svc-ivr? :: GenericWrite

?> Which relation lets svc-ivr change Domain-Admins? :: WriteDACL
