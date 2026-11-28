HOOGHLY COURIERS, KOLKATA
Same-day parcels across Kolkata and Howrah. 300 riders, 6 hubs.

Ticket SEC-417, Wednesday 25 November 2026

From: Arpita Sen, rider app team lead
To:   the analyst on the bench

On Tuesday night someone outside changed the bank account that riders' payouts
go to (see server-access.log, from 23:38). Our riders sign in on the app and get
a login token (a JWT) that the app sends with every request.

What we have for you:
  captured-token.txt   a rider's token, copied from his phone during our app review
  server-access.log    the rider API's log for Tuesday, with the alg, kid, sub and
                       role the server read from each token
  wordlist.txt         guesses our pen tester put together for Kolkata
  key-rotation.txt     the new signing key we made on Wednesday morning
  fixed-token.txt      a token from the fixed login server, on our test phone

What our developers say is fine, please check:
  - The kid in the header (riders-2025.1, now riders-2026.2) is just the label of
    the key's version. The server looks it up in a fixed list of two keys; it is
    never used as a file name or in a database query.
  - We still use HS256 (one shared key), but the new key is 32 random bytes from
    the key vault, not a word a person chose.

We have already fixed the server so it refuses tokens with alg none, and tokens
now last 8 hours. Please prove the new key holds.
