CHANDAN TUTORIALS, PATNA
Ticket CT-77: refunds nobody asked for
Raised by: Sunita Prasad, director, Tuesday 24 November 2026

What happened
On Monday three parents rang to ask why the fee app sent them a "refund issued" SMS when they never
asked for a refund and never got any money back. Please check every refund from last week.

What is attached (exports from the fee app, 16 to 22 November)
  payments.csv      every fee payment: who paid, how much, and from which UPI ID (payer_vpa)
  refunds.csv       every refund: which payment it refunds (txn_id), how much, to which UPI ID
                    (refund_vpa), who issued it (staff) and who approved it (approved_by)
  staff-logins.csv  every sign-in to the fee app's staff screen
  app-audit.csv     other staff actions in the fee app: exports, edits, settings
All times are in UTC. Patna is UTC+5:30, so 18:15 UTC is 11:45 pm.

How refunds should work
- A refund always goes back to the same UPI ID that paid. The app can't check this; staff type the
  UPI ID in by hand.
- desk1 and desk2 are the two front-desk staff accounts. They work 9 am to 6 pm on the two front-desk
  PCs, 10.0.5.11 and 10.0.5.12, and every refund they issue needs the director's approval.
- On 21 November I refunded Rs 18,000 myself to Anjali's family because we closed the NEET weekend
  batch she had paid for. That one is correct.

Other normal things
- svc-sync is the attendance app company's server (198.51.100.40). It signs in every night at
  3 am Patna time (21:30 UTC) to copy the day's attendance. That is in our contract with them.
- I export the monthly fee-collection report myself.
