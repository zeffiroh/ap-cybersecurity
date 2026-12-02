## 5. Pivot: from the address to the account

Now **pivot**: take what you found and search again from a new angle. Did 198.51.100.77 ever succeed?

```tool siem
{"q": "Accepted src_ip=198.51.100.77 | table _time user auth_method", "n": 1, "files": ["auth.log"], "blank": ["q"]}
```

Then take the account it reached and ask how that account normally logs in.

```tool siem
{"q": "process=sshd user=sync action=success | table _time src_ip auth_method", "n": 3, "files": ["auth.log"], "blank": ["q"]}
```

?> Which account did 198.51.100.77 log in as? :: sync

?> From which address does that account normally log in? :: 10.60.0.15

?> How does it normally log in: password or publickey? :: publickey

A key-only service account logging in with a password, from the internet, at 02:17: that is not the stock server.
