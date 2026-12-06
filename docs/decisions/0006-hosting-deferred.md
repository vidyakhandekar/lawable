# 0006 – Run locally; choose hosting in Phase 6

- **Status:** Accepted, 2026-11-02

## Decision
- Phases 1–5 run the server on your laptop and test with curl.
- From Phase 6, the phone (Expo Go) calls the server on your laptop's **LAN IP address**. A phone can't reach the laptop as `localhost`.
- Free hosting options are compared in Phase 6.

## Consequences
- The demo works only on the same Wi-Fi until hosting is chosen.
