# 31: Error monitoring

Status: ready-for-human
Slice: 8 Finishing
Blocked by: 03
Spec: [spec.md](../spec.md)

## Done when

- [x] Errors in the browser and on the server are reported with the release they came from
- [ ] The User is alerted to new production errors
- [x] Reports leave out Task content, Comments, emails and sign-in details
- [x] Error pages are friendly and offer a way back

## Notes

- The service hasn't been chosen. Sentry is the suggestion; confirm with the User before creating an account.

## Comments

2026-12-24: The User chose Sentry. The code is built, and does nothing until the live site has the setting `NEXT_PUBLIC_SENTRY_DSN`, which the project in Sentry gives. Alerts come from that project: check that it emails them, once a first error has arrived.

- Only errors are sent: no traces, logs, recordings or visits.
- A report is built from a list of what may be in it, so anything else that Sentry collects stays out. Texts in double quotes, emails, database values and sign-in links are taken out of error messages.
- Failed emails are reported too, which 32 asks for.
- With `SENTRY_ORG`, `SENTRY_PROJECT` and `SENTRY_AUTH_TOKEN` as well, reports show the code as it was written instead of the minified one. If that upload fails, the new version still goes live.

2026-12-24: Tried on the live site. A test error arrived in Sentry with its release, and Sentry sent an alert for it; whether that reached the User's inbox isn't confirmed. Two things were wrong:

- An ad blocker stopped the first try. Reports now go by way of `/api/problems`, our own address.
- Sentry noted the IP address the report came from. It's now told not to, and `/api/problems` doesn't pass it on.
