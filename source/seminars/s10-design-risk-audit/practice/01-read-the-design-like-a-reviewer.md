## 1. Read the design like a reviewer

A new design: TeleConsult at Gomti Care Hospitals. For each part, list what data it holds or carries, who can reach it, and what the team has already decided. Health data is the most sensitive kind a hospital holds.

- [ ] Which parts are new, which exist already, which belong to someone else?
- [ ] Where do consultation notes live, and who can ask for them?
- [ ] Which decision worries you most, and why?

?> Which part runs the video call? :: VidyaCall

?> How many flows are in dataflow.txt? :: 6

?> How many days are there between the design's date and the launch target? :: 27

<details><summary>Model note</summary>

New: the Consult API. Existing: the app, the records database, the doctor portal. Someone else's: VidyaCall. Decision 1 is the worst: GET /consults/{id} checks only that the token is valid, so any patient can ask for any consult number. Decision 3 sends video of consultations to Frankfurt by default, without a contract. Decision 2 (shared logins, no MFA) means nobody can tell which doctor wrote or read a note.

</details>
