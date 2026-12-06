# 0012 – Node 26 LTS (via nvm-windows) and Expo SDK 58

- **Status:** Accepted, 2026-11-03 (Phase 1 check)

## Context
The laptop was on Node 20.19. Node 20 reached end-of-life in April 2026, and Expo SDK 58 (the latest) needs Node ≥ 22.13.

## Decision
- Use **Node 26.13.0**, the current LTS line, installed with **nvm-windows**, which was already on the laptop (`nvm use 26.13.0`). It ships with npm 11.20.
- A system-wide Node install would be shadowed by nvm on the PATH, so we don't use one.
- Create the app with **Expo SDK 58**.
- Pin the Node version in the root `package.json` (`engines`) and in `.nvmrc`, so a wrong version fails early with a clear message.

## Consequences
- Other projects on this laptop that need Node 20 or 22 can still switch with `nvm use <version>`.
- One React and one React Native version across the monorepo. Run `npm why react-native` if Metro complains (Expo monorepo guide).
