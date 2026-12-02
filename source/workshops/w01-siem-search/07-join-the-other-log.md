## 7. Search every log at once

The portal's API uses the same accounts as gw01. Search for the address with no field name: the SIEM looks in every log.

```tool siem
{"q": "198.51.100.77 | stats count by source", "n": 2, "files": ["access.log", "auth.log"], "blank": ["q"]}
```

It is in both. In the web log the address field is called `clientip`:

```tool siem
{"q": "clientip=198.51.100.77 | table _time user uri_path uri_query status bytes", "n": 2, "files": ["access.log"], "blank": ["q"]}
```

?> Which file did it export first from the portal? (file name) :: dealers.csv

Status 200 and 482,113 bytes: the export worked.
