## 2. Failed logons (4625)

Every failed sign-in writes event **4625**. Put `4625` in **Event IDs** and read the list.

```tool events
{"file": "eventlogs/Security.jsonl", "ids": "4625", "n": 15, "blank": ["ids", "src", "q"]}
```

Most come from one address. Add it in **Text** to keep only those. Open one and read its **Logon Type**.

```tool events
{"file": "eventlogs/Security.jsonl", "ids": "4625", "q": "203.0.113.88", "n": 14, "blank": ["ids", "src", "q"]}
```

?> How many failed logons came from 203.0.113.88? :: 14

?> What logon type are they? (number) :: 10

?> Is Vandana's single failure at 04:02 part of the attack? (yes or no) :: no

> Hint: logon type 10 is Remote Desktop. Vandana's failure is type 2 (at the keyboard) from 127.0.0.1, followed by a success ten
> seconds later: a typo, not an attack.
