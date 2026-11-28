## 7. Rank every finding

Eight findings in the register and three from staging. Score K-02's vector, then rank the lot.

```tool patch
{"vec": "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:C/C:H/I:H/A:N", "n": 10, "blank": ["vec"]}
```

?> What is the CVSS base score of K-02? :: 10

?> Which finding ID should be fixed first? :: K-02

?> How many register findings are "patch now"? :: 2

<details><summary>Model note</summary>

K-02 (pull-request code runs with secrets) scores 10.0 and is exploited: patch now, with K-01, the public recordings bucket (7.5, but exploited and on the internet, and these are children's lessons). Log4Shell on the transcoder ranks next (known exploited, not internet-facing): this week. K-03 scores 9.9 but isn't reachable from outside by itself: it's what made K-02 so bad, so fix it the same day as K-02 whatever the tool says. The chat bot token (5.4) can wait for a routine cycle, but revoke it today: revoking costs a minute.

</details>
