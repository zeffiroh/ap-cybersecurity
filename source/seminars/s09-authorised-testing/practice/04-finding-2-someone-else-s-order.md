## 4. Finding 2: a reset anyone can answer

The shop resets a password with a security question. Ask which question jim@nimbu.shop has. Then look for the answer where anyone could: the public product pages (reading them is fine; posting to them is out of scope). Reset jim's password, the one account the letter lets you change.

```tool proxy
{"m": "POST", "p": "/api/reset", "h": "", "b": "{\"email\": \"jim@nimbu.shop\", \"answer\": \"bruno\", \"newPassword\": \"Test-NM05-reset\"}", "s": 200, "blank": ["p", "b"]}
```

- [ ] GET /api/reset-question?email=jim@nimbu.shop: which question?
- [ ] Where did you find the answer? (the product and the reviewer, not a quote)
- [ ] One reset, on jim only, then stop

?> What is jim's security question about? (one word) :: pet

?> What answer resets his password? :: bruno

<details><summary>Model note</summary>

**NM-05.** /api/reset-question returns "What is your pet's name?". Jim's own public reviews of the headset and the lock-pick set name his dog. POST /api/reset with that answer returns 200 and changes the password, with no email to the account's owner. Fix: reset only through a one-time link sent to the account's email, rate-limited; drop security questions (OWASP WSTG-ATHN-08 and WSTG-ATHN-09). Retest: /api/reset no longer accepts an answer.

</details>
