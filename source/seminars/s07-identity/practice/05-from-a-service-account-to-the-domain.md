## 5. From a service account to the domain

An hour and a half later svc-ivr logs on with its real password. It is not an admin. Find how it became one, then what it did with the rights.

```tool events
{"file": "eventlogs/dc01-Security.jsonl", "ids": "5136, 4728", "n": 4, "blank": ["ids", "src", "q"]}
```

```tool events
{"file": "eventlogs/build01-Security.jsonl", "ids": "4624, 4672, 4688", "q": "svc-ivr", "n": 4, "blank": ["ids", "src", "q"]}
```

- [ ] Which 5136 events are the attack, and which object did each change?
- [ ] When did svc-ivr join Domain Admins, and who added it?
- [ ] On build01: when did svc-ivr log on, and what was the findstr looking for?

?> At what UTC time (HH:MM:SS) was svc-ivr added to Domain Admins? :: 08:17:30

?> Which attribute of Domain Admins did svc-ivr change first? :: nTSecurityDescriptor

?> Which file on build01 holds the cloud key? (file name) :: config.toml
