---
status: investigating
trigger: "500 Internal Server Error on multiple endpoints (profile, permissions, subscriptions) after database reset"
created: 2026-04-29
updated: 2026-04-29
---

# Symptoms
- `api/v1/auth/profile` -> 500
- `api/v1/users/me/permissions` -> 500
- `api/v1/subscriptions/current` -> 500
- `api/v1/subscriptions/my-limits` -> 500

# Current Focus
- hypothesis: PrismaClient is out of sync with the database schema despite generation, or a missing field in the seeded data is causing failures in service logic.
- test: Add explicit logging in global exception filter to see the actual error message and stack trace.
- expecting: To see a Prisma error related to missing columns or failed constraints.
- next_action: Add logging to Global Exception Filter.

# Evidence
- user reported 500 errors in browser console.
- backend logs show `Prisma Op: findUnique on User` but no explicit error messages (might be swallowed or not logged).
- `test-prisma.js` earlier showed `The column (not available) does not exist`.

# Eliminated Hypotheses
- 

# Resolution
- root_cause: 
- fix: 
- verification: 
- files_changed: []
