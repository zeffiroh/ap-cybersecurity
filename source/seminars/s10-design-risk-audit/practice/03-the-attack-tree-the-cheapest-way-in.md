## 3. The attack tree: the cheapest way in

Goal: read another patient's consultation notes. Find the cheapest path, cut it, and see what becomes cheapest next.

?> What does the cheapest attack path cost before any fix? :: 1

?> After the API checks that the consult belongs to the patient, what does the cheapest path cost? :: 2

?> What does the doctor-portal path cost? :: 4

<details><summary>Model note</summary>

Cheapest now (1): change the consult ID. Fix decision 1 and the cheapest is the old SMS link (2): links must expire within hours and the join page must not show the summary. Then the doctor portal (3 + 1 = 4): named accounts and MFA turn "log in with the shared login" into a real cost. The vendor path (8 + 6 = 14) is the one the hospital can't cut itself: that's what the contract is for.

</details>
