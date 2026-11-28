## 3. Compare with the real scanners

The platform team's saved Trivy, Checkov and Prowler output is in captured/. Where do they agree with step 2, and what does each see that the others can't?

?> How many Terraform checks failed in Checkov? :: 4

?> For how many days does the cloud keep its audit trail? :: 30

?> Which Checkov check finds the open database port that the code scanner missed? (check ID) :: LAB_TF_215

<details><summary>Model note</summary>

Trivy: 37 findings in the image, the same two medium libraries as step 2, plus OS packages, and "running as root" from the image itself. Checkov: four failures, including LAB_TF_215, port 5432 open to the world, which the code scanner missed. Prowler sees the running account: ci-builder is an administrator, the recordings bucket and the database are public, and the audit trail is kept only 30 days. CERT-In's Directions of 28 April 2022 ask for 180 days of logs kept in India: that's a finding of its own. Prowler also passes the thumbnails bucket: public on purpose.

</details>
