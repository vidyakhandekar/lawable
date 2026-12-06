# 0002 – Email-only login for v1

- **Status:** Accepted, 2026-11-02
- **Changes plan.md:** Privacy section ("phone OTP or email") → email only for v1.

## Context
Phone OTP through Supabase Auth needs an SMS provider (e.g. Twilio), which is paid. The plan allows only free tiers.

## Decision
- Supabase Auth **email one-time code** (a short numeric code, typed into the app).
- Not a magic link: a link has to open the app through deep-link setup, while a code works with any email app on any phone.
- The Login design (`design/login_consent/`) has been updated: no phone tab; step 1 is email, step 2 is the code; the consent box also says what we store (email + saved chats) and why.
- `screen.png` was re-rendered from the updated HTML.

## Consequences
- Users without email can't save chats. They can still use everything as guests.
- **Check before Phase 11:** Supabase's built-in email sender is meant for testing and has low limits. Real users may need a custom SMTP sender. Any such service, even a free one, will be proposed to you first.
- Phone login can return later if a free or paid SMS option is approved.
