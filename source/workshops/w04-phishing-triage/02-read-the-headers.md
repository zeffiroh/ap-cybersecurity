## 2. Read the headers first

Open **gst-notice.eml**. Three header lines do most of the work:

- **From**: who the email *says* it is from. Anyone can type anything here.
- **Return-Path**: where bounces go, set by the sending server. If it is a stranger's domain, ask why.
- **Authentication-Results**: what our mail server checked. **SPF** (was the sending server allowed to send for that domain?),
  **DKIM** (is the signature intact?), **DMARC** (does the visible From domain line up with them?).

?> What is the SPF result for gst-notice.eml? :: fail

?> Which domain does its link really go to? :: gst-refunds-portal.example

A tax refund that "lapses in 24 hours", from a domain that is not the government's, failing every check: phishing.
