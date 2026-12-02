## 6. Parse a raw log into fields

The SIEM guessed the portal's fields from `key=value` pairs. A pipeline needs a real parser. Write one pattern for the `buyerauth` sign-in lines only (success and failure). No starting pattern this time.

- [ ] Parse every buyerauth login line, with action, user and src_ip as fields
- [ ] Which lines stay red, and is that right?

```tool parse
{"file": "auth.log", "pat": "%{SYSLOGTIMESTAMP:time} %{HOSTNAME:host} buyerauth\\[%{INT:pid}\\]: login action=%{WORD:action} user=%{EMAILADDRESS:user} src_ip=%{IP:src_ip} %{GREEDYDATA:rest}", "n": 84, "blank": ["pat"]}
```

?> How many lines of auth.log does a correct buyerauth login pattern parse? :: 84

?> Which other buyerauth event, not a login, stays red? (the word after the pid) :: reset
