## 4. Write the design review memo

Turn your model into decisions for Dr Farah Siddiqui and Rohit Srivastava: the decision asked for first, at most three go-live conditions, what can wait, and what's good. Write it in a Notes cell.

<details><summary>Model memo</summary>

**Design review: TeleConsult v1.2**  ·  To: Dr Farah Siddiqui (Digital Health), Rohit Srivastava (Engineering)  ·  From: Security  ·  20 November 2026

**Decision asked for:** go-live on 15 December only if the three conditions below are met. Otherwise delay.

**Go-live conditions (must):**
1. GET /consults/{id} returns a consult only to its own patient (404 otherwise). Today any patient can read any other patient's notes.
2. VidyaCall recording is off for Gomti's account, and a DPA is signed that meets procurement policy P-7 (6-hour incident notice, no staff access without approval). If VidyaCall can't sign it, use the India-hosted provider.
3. Join links expire 2 hours after the consult ends, and the join page shows no clinical summary.

**Before the end of the quarter (should):** named doctor accounts with MFA on the portal; notes signed by their author.

**Accepted risks (need sign-off):** none proposed. Shared logins on clinical records can't be accepted by Digital Health alone.

**What's good:** OTP sign-in for patients; the records database is encrypted; logs stay in India for 180 days.

</details>

- [ ] The decision asked for is the first line
- [ ] At most three must-fix conditions, each with its reason
