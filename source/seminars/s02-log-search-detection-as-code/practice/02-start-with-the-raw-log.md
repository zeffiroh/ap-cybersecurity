## 2. Start with the raw log

The question for this case: **did anyone get into a buyer's account, how, and what did they change?** Read the raw lines with `grep` before you trust any search.

- [ ] Count the portal's failed sign-ins and the SSH failed passwords separately
- [ ] Which reasons does the portal give for a failure?
- [ ] Is the SSH noise part of this story? Did 192.0.2.77 ever get in?

?> How many failed buyer sign-ins are in auth.log? :: 57

?> How many of them were for an account that doesn't exist? (reason=unknown_user) :: 39
