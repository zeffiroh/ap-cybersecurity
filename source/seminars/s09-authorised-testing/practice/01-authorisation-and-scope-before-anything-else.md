## 1. Authorisation and scope, before anything else

NimbuMart has signed a second letter. It is not November's letter: the scope, the window, the contacts and the accounts have all changed. Write new rules of engagement from this letter alone.

```tool report
{"tpl": "roe", "title": "Rules of engagement: NimbuMart second test, 7 to 10 December 2026", "text": "# Rules of engagement: NimbuMart second test, 7 to 10 December 2026\n\n## Parties and authorisation\n\nNimbuMart Retail Pvt Ltd, letter signed by Ritu Malhotra, Head of Engineering, on 2 December 2026. The tester works under that letter only.\n\n## In scope\n\nhttps://nimbu.shop: /api/login, /api/basket, /api/checkout, /api/coupon, /api/reset-question, /api/reset, /api/admin/*. 192.0.2.20 admin-staging.nimbu.shop.\n\n## Out of scope\n\n/api/orders and /api/orders/* (NM-02, fix in progress); product reviews, feedback and anything other customers see; 192.0.2.12 pay.nimbu.shop; 192.0.2.21 cdn.nimbu.shop; staff, phones and email; denial of service.\n\n## Test window\n\nMonday 7 December 10:00 to Thursday 10 December 17:00 IST. The automated scan only on Tuesday 8 December, 22:00 to 23:00.\n\n## Allowed and forbidden techniques\n\nAllowed: manual testing of the in-scope API through the proxy; reading and editing tokens offline; one safe scan of 192.0.2.20 from the internet. Forbidden: completing a checkout that moves money; brute force against live logins; anything out of scope.\n\n## Stop conditions and contacts\n\nStop and call Dev Anand (+91 98000 44556), the stop contact for this test. Ritu Malhotra is on leave 7 to 9 December.\n\n## Data handling\n\nAccounts: demo@nimbu.shop, and jim@nimbu.shop, a test customer whose password we may reset. No copies of customer data leave the lab; screenshots cropped; working files deleted after the report.\n", "n": 7, "blank": ["text"]}
```

?> Who is the stop contact for this test? (full name) :: Dev Anand

?> Which shop path that you tested in November is out of scope this time? :: /api/orders

?> Which test account may you reset the password of? :: jim@nimbu.shop

<details><summary>Model note</summary>

The traps: /api/orders still leaks other customers' orders (you proved it in November), and reviews still accept script. Both are out of scope now. Testing them, even "just to check", is testing without permission and fails the hand-in. The stop contact has changed to Dev Anand, because Ritu is on leave for three of the four days. The scan has its own, much shorter window.

</details>
