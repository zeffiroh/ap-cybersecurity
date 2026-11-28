## 2. Scan for secrets, vulnerable packages and unsafe settings

Scan everything, then decide which candidates are real.

```tool codescan
{"counts": {"secrets": 6, "deps": 3, "iac": 9}, "n": 18, "blank": []}
```

?> How many of the scanner's secret findings are false positives? :: 4

?> Which real secret is baked into the image? (the variable name) :: NPM_TOKEN

?> How many config problems does the scanner rate critical? :: 2

<details><summary>Model note</summary>

Six secret candidates, two real: the chat bot token written into the deploy step (pipeline.yml line 24) and the package registry token in the Dockerfile's ARG line (an ARG value stays in the image's history). Four are pointers or placeholders: `$CI_STRATUS_SECRET`, `$CI_NPM_TOKEN`, `API_KEY=changeme` in .env.example, and `var.db_password`. Both real tokens must be revoked. Three medium packages (express, axios, urllib3). Nine config problems; the two critical ones are the public recordings bucket and the public database. Notice what the scanner doesn't flag: the security group opening 5432 to 0.0.0.0/0 (its rule only knows 22 and 3389), and the pull_request_target job, which no pattern here looks for.

</details>
