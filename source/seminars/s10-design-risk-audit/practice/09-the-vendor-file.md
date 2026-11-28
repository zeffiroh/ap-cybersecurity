## 9. The vendor file

VidyaCall is the cheapest, and the contract isn't signed. Read its answers against Gomti's own hard requirements (procurement policy P-7, at the bottom of the file) and write the review. End with a decision.

```tool report
{"tpl": "vendor", "title": "Vendor security review: VidyaCall Video (TeleConsult video calls)", "text": "# Vendor security review: VidyaCall Video (TeleConsult video calls)\n\n## Vendor and service\n\nVidyaCall Video Ltd, video calls by web link, optional recording. 31% cheaper than the India-hosted provider.\n\n## Data they will handle\n\nPatients' names, mobile numbers, and the video and audio of consultations: health data. Recording is on by default: we turn it off.\n\n## Evidence of security\n\nISO/IEC 27001 valid to March 2028; SOC 2 Type II under NDA, to be read before signing.\n\n## Access and encryption\n\nTLS 1.3; recordings encrypted with vendor-managed keys. Support staff can watch recordings: fails P-7 (c) unless the contract forbids it without our written approval.\n\n## Incident notice\n\n72 hours after confirmation. Fails P-7 (b): we need 6 hours from awareness, because our own CERT-In clock is 6 hours.\n\n## Sub-processors and location\n\nFrankfurt and Dublin; an India region only on the 2027 roadmap. Health data leaving India needs the DPDP Act's transfer rules checked with Legal.\n\n## Exit plan\n\nDeletion within 30 days with a certificate: acceptable.\n\n## Risk rating and decision\n\nHigh as offered. Reject unless VidyaCall signs a DPA with 6-hour notice and no staff access to consultations, and recording stays off. Otherwise use the India-hosted provider.\n", "n": 8, "blank": ["text"]}
```

?> How many hours does VidyaCall offer for incident notice? :: 72

?> Which P-7 requirement does that notice fail? (one letter) :: b

?> In which city is VidyaCall's main hosting? :: Frankfurt
