## 5. In the cloud

Follow the app's key through the audit trail. Phones use it all night to upload photos; find what doesn't look like a phone.

- [ ] What did the key do from 198.51.100.140, and what was refused?
- [ ] Which objects and tables, and how much?
- [ ] Did any cloud action come from MedKart's office or VPN addresses that night, apart from the archiver and IT?

?> How many objects did 198.51.100.140 download from the bucket? :: 2

?> How many address rows did it read? :: 3465

?> Which action did a guardrail refuse? :: CreateAccessKey

<details><summary>Model note</summary>

From 198.51.100.140 with stratus-cli/2.13: GetCallerIdentity at 03:02:11, ListObjects, then GetObject of the October and November prescription archives (03:05 and 03:09, about 2.1 GB), ListTables on orders-db, and ReadRows on addresses (3,465 rows, 03:16:05). ReadRows on payments was denied: the policy doesn't allow it. CreateAccessKey was denied by the guardrail no-new-keys-for-apps. Everything else that night is phones uploading photos, the archiver from the office at 02:00, and r.das at 05:31.

</details>
