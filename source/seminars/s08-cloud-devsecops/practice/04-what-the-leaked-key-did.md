## 4. What the leaked key did

Read pr-1187.txt, then follow ci-builder's key through the audit trail.

?> At what time (UTC) did the pull request's postinstall script send the CI's variables out? (HH:MM:SS) :: 18:52:31

?> How many recordings did the attacker download? :: 4

?> How many calls does the audit trail record from 198.51.100.23? :: 8

<details><summary>Model note</summary>

At 18:51 on 17 November an account made two days earlier opens "Fix typo in README". It also adds a postinstall script to package.json. The preview job runs on pull_request_target, checks out the pull request and runs npm ci: at 18:52:31 the script sends every environment variable, the cloud key included, to collect.paste-drop.example. At 19:02:11 the key is used from 198.51.100.23: who am I, list the buckets, list the recordings, four class recordings downloaded (classes 8, 9 and 10), then at 19:12:30 a second access key. The author closed the pull request without merging: nothing in Git history shows it. These are children's lessons: personal data of children under the DPDP Act, and a reportable incident (seminar 6's clocks).

</details>
