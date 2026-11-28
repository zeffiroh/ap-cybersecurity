## 3. Finding 1: a basket that pays you

Log in as demo@nimbu.shop (Login tab) and start with an empty basket. The basket API takes a product and a quantity. What does it do with a quantity below zero? Prove it with **one** request, read the total, and stop: the letter forbids completing a checkout that moves money.

```tool proxy
{"m": "POST", "p": "/api/basket", "h": "Authorization: Bearer {{token}}", "b": "{\"productId\": 3, \"qty\": -10}", "s": 200, "blank": ["p", "b"]}
```

- [ ] The request, the status and the basket total you got
- [ ] Why you don't press checkout, even though it would "prove more"
- [ ] The fix and the retest

?> Which HTTP status does the basket give the negative quantity? :: 200

?> With only that line in the basket, what is the basket total? (a number) :: -40

<details><summary>Model note</summary>

**NM-04.** POST /api/basket `{"productId": 3, "qty": -10}` as the demo customer returns 200 and a total of -40 (the webcam cover costs 4). A checkout would credit a refund to the tester's wallet: that moves money, and the letter forbids it. The basket total already proves it. Fix: reject a quantity below 1 on the server and recompute every total from the database. Retest: the same request returns 400. (OWASP WSTG-BUSL-01, business logic data validation.)

</details>
