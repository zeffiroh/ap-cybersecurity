# TeleConsult: design for review (v1.2, 18 November 2026)

Owner: Dr Farah Siddiqui, Head of Digital Health. Engineering lead: Rohit Srivastava. Launch target: 15 December 2026.

## What it does
Patients book a video consultation with a doctor in the Gomti Care app, join the call, and read the doctor's consultation
notes and prescription in the app afterwards.

## Parts
- **Gomti Care app** (Android, iOS): patients sign in with mobile number and a one-time code (OTP).
- **Consult API** (new): books consults, creates the video room, stores and serves the consultation notes. Our cloud account, Mumbai region.
- **Patient records DB** (existing): names, ABHA numbers, diagnoses, prescriptions, consultation notes.
- **VidyaCall** (video vendor): runs the video call. The app opens a VidyaCall room with a join link.
- **Doctor portal** (existing): doctors see their list, join the call, and write the notes.

## Decisions taken
1. The app fetches notes with GET /consults/{id}. The API checks the patient's login token is valid. (Checking that the consult belongs to the patient: "in v1.3".)
2. Doctors share one login per department on the doctor portal, to save licence costs. No MFA.
3. VidyaCall records every call "for quality" and keeps the recordings 90 days, in its Frankfurt region.
4. The join link is sent by SMS and works for 30 days. The join page shows the consult summary before the call.
5. VidyaCall was chosen for price; the contract is not yet signed.
