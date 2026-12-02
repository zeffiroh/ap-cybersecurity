## 2. Scope it from the logs

What happened and how much. The log is in IST. This time not every request worked: count only what the portal actually sent.

- [ ] How many requests came from 203.0.113.77, and how many returned a document?
- [ ] First and last request, in IST and then UTC
- [ ] What program did the downloader use? What does a normal user's request look like?

?> How many requests did 203.0.113.77 make? :: 1620

?> How many documents did the portal actually send to 203.0.113.77? :: 1486

?> At what UTC time (HH:MM) did the downloading stop? :: 15:49

?> Which program did the downloader's user agent name? (the name before the slash) :: Go-http-client

<details><summary>Model note</summary>

1,620 requests for document numbers 400001 to 401620 in order, about one every three seconds, from 19:52 to 21:19 IST (14:22 to 15:49 UTC). 1,486 returned 200 with a document; 134 returned 404 (no document with that number). The user agent is Go-http-client/1.1, a script; real users show PolicyDesk/7.1 or a browser. The downloading had finished 11 minutes before the email arrived.

</details>
