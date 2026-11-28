## 5. Finding 3: a token with no signature

The support ticket holds the demo customer's token. Decode it in the JWT inspector and try the wordlist. Then try the other classic mistake: under "Edit and re-sign", set role to admin and the algorithm to **none**, make the token, and send it to /api/admin/users through the proxy.

```tool jwt
{"tok": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOjMsImVtYWlsIjoiZGVtb0BuaW1idS5zaG9wIiwicm9sZSI6ImN1c3RvbWVyIiwiaWF0IjoxNzk2NzA0MjAwLCJleHAiOjE3OTY3MDc4MDB9.e07IHbdcN-1E-lChUm4vczp1gbfzcxujY4k2O4oAebQ", "blank": []}
```

```tool proxy
{"m": "GET", "p": "/api/admin/users", "h": "Authorization: Bearer PASTE-THE-UNSIGNED-TOKEN-HERE", "b": "", "s": 200, "blank": ["h"]}
```

- [ ] What the token says, and whether the wordlist finds its secret
- [ ] The unsigned token: header, payload, and nothing after the last dot
- [ ] The status from /api/admin/users. Write how many accounts it lists, not their emails

?> Which role does the ticket's token carry? :: customer

?> Does the wordlist find the token's secret? (yes / no) :: no

?> Which HTTP status does /api/admin/users return to the unsigned admin token? :: 200

<details><summary>Model note</summary>

**NM-06.** The ticket's token is HS256, sub 3, role customer, valid for one hour. None of the wordlist's secrets match: this time the secret is strong. But the admin API accepts `{"alg": "none"}` with `"role": "admin"` and no signature, and returns 200 with the user list (4 accounts; not copied into the notes). Fix: the server fixes the algorithm (HS256 with its own key only) and rejects alg none; it never takes the algorithm from the token. Retest: the unsigned token gets 401. (OWASP WSTG-SESS-10, testing JSON Web Tokens.)

</details>
