## 6. Score and rank

Score the three new vectors in findings.csv, then rank the register.

```tool patch
{"vec": "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:N", "n": 9.1, "blank": ["vec"]}
```

?> What is the CVSS base score of NM-05, the reset finding? :: 9.1

?> What is the CVSS base score of NM-04, the basket finding? :: 6.5

?> Which finding does the tool rank first? :: NM-05

<details><summary>Model note</summary>

NM-05 9.1 critical (no account needed, full account takeover). NM-06 8.2 high (no account needed; reads the user list, limited changes). NM-04 6.5 medium (needs a free account; integrity only, but the integrity is money). The tool puts NM-05 first: internet-facing and 9 or more. You could argue NM-04 up if wallet refunds can really be paid out to a bank: the score doesn't know the business, you do. Say so in writing.

</details>
