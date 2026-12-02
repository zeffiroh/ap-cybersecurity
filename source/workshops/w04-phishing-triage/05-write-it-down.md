## 5. Write it down, then where next

One line each, for the person who reported it and for the next analyst:

- [ ] gst-notice.eml: phishing. SPF, DKIM and DMARC fail; Return-Path mailer-77.example; link to gst-refunds-portal.example; 24-hour pressure. Block the domain, warn accounts.
- [ ] supplier-bank-change.eml: fraud request. indig0-dyes.example (zero, not o) asks to pay INV-2219, Rs 3,84,000, to a new account and says not to call. Stop the payment; call Indigo Dyes on the number from a past invoice.
- [ ] courier.eml: phishing. Passes checks, but we expect no parcel and use one courier; asks for a card payment. Block the domain.
- [ ] fabric-sale.eml: spam. Marketing with an unsubscribe link, asks for nothing.
- [ ] payroll.eml: genuine. Our own server, our own portal. Thank the reporter: reporting was still right.

**Seminar 3: SOC triage** takes a phishing report further: a YARA rule that catches the attachment, an intel note, and an AI
assistant's verdicts to check.

- [See the seminar]({{site}}seminars.html?id=4)
- [All job paths]({{site}}careers.html)
