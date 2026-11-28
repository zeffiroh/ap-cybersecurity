## 8. Retest, then tell the board

Write the board note for this test: the ask first, then the risk in business words.

```tool report
{"tpl": "escalation", "title": "Note to the board: the second security test", "text": "# Note to the board: the second security test\n\n## The ask\n\nApprove three days of fixes before the holiday sale, and replace security questions with emailed reset links for every customer.\n\n## Severity and why\n\nHigh. Anyone could take over a customer account whose security answer can be found, and anyone could act as an administrator on the new admin API.\n\n## What we know\n\n- Each problem was proved with one request, on test accounts only. No money moved: checkout was not pressed.\n\n## What we don't know\n\n- Whether real customers' answers have already been used. Reset logs should be checked for resets made without an email.\n\n## Impact so far\n\nNone known. If exploited: account takeovers, refunds paid to attackers, and a personal data breach that may have to be reported.\n\n## What I've done\n\nFindings sent to Engineering on 10 December; retest dates requested in writing.\n\n## Evidence\n\nFindings report and rules of engagement, 10 December 2026.\n", "n": 7, "blank": ["text"]}
```

?> The fixes are ready on 14 December. Is a retest that day inside this letter's window? (yes / no) :: no
