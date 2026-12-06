# 0005 – npm workspaces with a `shared/` package

- **Status:** Accepted, 2026-11-02
- **Changes plan.md:** adds a `shared/` folder to the repo layout.

## Context
The app and the server must agree on the shapes of `Facts`, `Answer`, the follow-up responses and every request body. Two hand-copied versions would drift apart.

## Decision
- The root `package.json` declares workspaces `app`, `server` and `shared`.
- `shared/` holds **zod schemas** and the TypeScript types inferred from them. The server validates requests and LLM output with them; the app validates server responses with them.

## Consequences
- Slightly more setup. Expo's bundler (Metro) has to resolve the workspace package; check this in Phase 1.
- One source of truth: changing a schema shows type errors on both sides immediately.
