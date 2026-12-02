MALABAR SPICE KITCHEN, KOCHI - INCIDENT NOTE
Written Monday afternoon by Anil Mathew (owner)

Our online ordering site is order.malabarspice.example. Customers order on
their phones and pay by UPI on the /pay page. Every payment should land in
our bank's UPI ID, malabarspice@exbank, and the bank sends us a settlement
line for each one (upi-settlements.csv).

Today's lunch orders show as "paid" in the order app, but not one rupee of
them has reached the bank. The bank says the payments went to a different
UPI ID. I did not change anything. I have not signed in to the admin pages
since last week.

Who can sign in to the admin pages (/admin):
  anil    owner
  rekha   restaurant manager, updates the menu and prices from the
          restaurant's office connection (203.0.113.40)

Normal traffic you will see:
  - UptimeBot, our site monitor, calls /health every 30 minutes from
    192.0.2.10, day and night.
  - Rekha changed the biryani price on Sunday evening, as agreed.

Files (times):
  access.log           the web server's log. Times are Indian time (+0530).
  orderapp.jsonl       the ordering app's own log. Times are UTC (Z).
  upi-settlements.csv  the bank's settlement file. Times are Indian time.

The Merged timeline puts all three in one list in UTC. Kochi is UTC+5:30.
