## 7. The Statement of Applicability

Mark each ISO/IEC 27001 control met, partial, gap or not applicable, with the evidence from controls-evidence.txt. "Met" without evidence isn't met.

```tool compliance
{"fw": "iso", "ans": {"iso:5.1": {"s": "met", "e": "Policy v5, board approval 9 Jan 2026; 97% acknowledged"}, "iso:5.2": {"s": "met", "e": "Full-time CISO; RACI for incidents and suppliers"}, "iso:5.9": {"s": "partial", "e": "12% of clinic PCs without an owner"}, "iso:5.15": {"s": "met", "e": "Quarterly reviews Q1 to Q3"}, "iso:5.19": {"s": "gap", "e": "VidyaCall: no contract, no DPA"}, "iso:5.24": {"s": "met", "e": "IR plan v4 with CERT-In step; tabletop September"}, "iso:5.29": {"s": "met", "e": "Hospital BCP with downtime procedures"}, "iso:5.30": {"s": "gap", "e": "No recovery test of patient-facing apps; TeleConsult has no plan"}, "iso:6.3": {"s": "partial", "e": "88% completed"}, "iso:7.2": {"s": "met", "e": "Badges, guards, logged server rooms"}, "iso:8.2": {"s": "gap", "e": "11 shared department logins on the doctor portal"}, "iso:8.5": {"s": "gap", "e": "No MFA on the doctor portal"}, "iso:8.7": {"s": "partial", "e": "Not on the imaging workstations"}, "iso:8.8": {"s": "gap", "e": "pacs01 MS17-010 missing 214 days (IA-2026-19)"}, "iso:8.13": {"s": "met", "e": "Nightly encrypted offsite; restore test 2 Oct 2026"}, "iso:8.15": {"s": "met", "e": "Audit trail and app logs, 180 days in India"}, "iso:8.16": {"s": "met", "e": "24x7 managed SOC"}, "iso:8.20": {"s": "met", "e": "Imaging VLAN; guest Wi-Fi separate"}, "iso:8.24": {"s": "met", "e": "TLS 1.2+, DB encrypted, yearly documented rotation"}, "iso:8.28": {"s": "partial", "e": "Code review; no security testing before release"}}, "n": 5, "blank": []}
```

?> How many ISO controls are gaps? :: 5

?> Which two gap controls does TeleConsult's decision 2 (shared logins, no MFA) cause? (two control numbers, smaller first, separated by "and") :: 8.2 and 8.5

<details><summary>Model note</summary>

Gaps: 5.19, 5.30, 8.2, 8.5, 8.8. Partial: 5.9, 6.3, 8.7, 8.28. The rest met, each with its evidence. Gomti is a better-run organisation than Banyan on paper, which makes the gaps easier to see: almost all of them come from TeleConsult and pacs01.

</details>
