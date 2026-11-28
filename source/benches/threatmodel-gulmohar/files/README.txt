GULMOHAR NAGARI SAHAKARI BANK, NASHIK - IT REQUEST IT-2611-07
From: Smita Gaikwad, IT officer
To: security review

The board wants the new daily deposit collection app on all 14 agents' phones from next
month. Before that, the statutory auditor wants a threat model: what could go wrong,
and what stops it.

Please:
  1. Load our system into the Threat model program (model.txt is already in its format:
     copy it into the STRIDE box).
  2. Find the real weaknesses in the vendor's design (system-design.txt).
  3. Work out the cheapest way to steal from a shopkeeper (attack-tree.txt goes in the
     Attack tree tab).
  4. Write the threat and the fix in the right STRIDE boxes.

Two worries from the auditor's first visit. Check them against the design, they may
already be handled:
  a. "Port 80 is open on the server, so collection data may travel unencrypted."
  b. "If the SMS provider goes down, shopkeepers get no receipt and the bank can't
     prove the deposit."

Files on this bench:
  model.txt          the system, one element per line, ready for the STRIDE tab
  attack-tree.txt    the attack tree with a cost for each step, ready for the Attack tree tab
  system-design.txt  the vendor's design notes
