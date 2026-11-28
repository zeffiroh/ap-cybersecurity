## 10. A tested Python check

The check below knows Kitaab's kinds of secret, and its tests prove it stays quiet on pointers and placeholders. Run it on the repository.

- [ ] Every assert passes
- [ ] It finds the two real secrets and none of the four false positives from step 2
- [ ] Add a test of your own: a secret it should catch but doesn't yet

?> How many secrets does the Python check find in repo/? :: 2

<details><summary>Model note</summary>

All tests pass; 2 secrets: the chat bot token in pipeline.yml line 24 and the registry token in the Dockerfile line 2. The four false positives from step 2 stay quiet because the rule skips `$` (a CI variable), `var.` (a Terraform variable) and the placeholders `changeme` and `example`. A good extra test: a token inside a URL's user part, or a private key block.

</details>
